import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Room, RoomEvent, RemoteTrack, Track } from 'livekit-client';
import {
  Radio, Play, Moon, Pause, Volume2, Globe, Users, RefreshCw,
  Search, ShieldAlert, Sparkles, Filter, CheckCircle2, AlertCircle, Plus,
  Headphones, VolumeX, X, RadioTower, Sliders
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiGatewayUrl, fetchWithAuth } from '@/lib/api';
import { adminGet, adminPost, adminQueryKeys } from '@/lib/adminApi';

interface RoomStats {
  totalRooms: number;
  coldStartRooms: number;
  userHostedRooms: number;
  activeStreams: number;
  playingStreams: number;
  sleepingStreams: number;
  streamStartsTotal: number;
  versesStreamedTotal: number;
}

interface LiveRoomItem {
  id: string;
  title: string;
  subtitle: string;
  roomType: string;
  status: string;
  participantCount: number;
  audioConfig?: {
    isGuidedReciter?: boolean;
    countryCode?: string;
    countryName?: string;
    slot?: number;
    series?: string;
    livekitRoomName?: string;
    livekitServerUrl?: string;
  };
  liveSessionConfig?: {
    originType?: string;
    reciterName?: string;
    readingFrom?: string;
    readingTo?: string;
    occasionRule?: string;
  };
  lastActivityAt: string;
}

export function GlobalRoomsAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Silent LiveKit Auditing State
  const [activeAudioRoom, setActiveAudioRoom] = useState<LiveRoomItem | null>(null);
  const [lkRoom, setLkRoom] = useState<Room | null>(null);
  const [mushafState, setMushafState] = useState<{ surah?: number; ayah?: number; page?: number; verseKey?: string } | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.85);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Filters
  const [originFilter, setOriginFilter] = useState<string>('COLD_START');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [seedCountryInput, setSeedCountryInput] = useState<string>('');

  const overviewQuery = useQuery({
    queryKey: adminQueryKeys.roomsOverview(),
    queryFn: ({ signal }) =>
      adminGet<{ success?: boolean; stats?: RoomStats }>(
        '/api/v1/admin/rooms/overview',
        undefined,
        signal,
      ),
  });

  const roomFilters = useMemo(
    () => ({
      originType: originFilter !== 'ALL' ? originFilter : undefined,
      countryCode: countryFilter !== 'ALL' ? countryFilter : undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      q: searchQuery.trim() || undefined,
      limit: 30,
    }),
    [originFilter, countryFilter, statusFilter, searchQuery],
  );

  const roomsQuery = useQuery({
    queryKey: adminQueryKeys.rooms(roomFilters),
    queryFn: ({ signal }) =>
      adminGet<{ items?: LiveRoomItem[]; total?: number }>(
        '/api/v1/admin/rooms',
        roomFilters,
        signal,
      ),
  });

  useEffect(() => {
    if (!roomsQuery.error) return;
    toast({
      title: 'Error loading rooms',
      description:
        roomsQuery.error instanceof Error
          ? roomsQuery.error.message
          : 'Failed to load live rooms.',
      variant: 'destructive',
    });
  }, [roomsQuery.error, toast]);

  const stats = overviewQuery.data?.stats ?? null;
  const rooms = roomsQuery.data?.items ?? [];
  const totalCount = roomsQuery.data?.total ?? 0;
  const loading = roomsQuery.isLoading;

  // Adjust HTML audio element volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Cleanup LiveKit connection on unmount
  useEffect(() => {
    return () => {
      if (lkRoom) {
        lkRoom.disconnect().catch(() => {});
      }
    };
  }, [lkRoom]);

  const handleLeaveSilent = async () => {
    if (lkRoom) {
      try {
        await lkRoom.disconnect();
      } catch {
        // Ignore cleanup disconnect failure
      }
    }
    setLkRoom(null);
    setActiveAudioRoom(null);
    setMushafState(null);
  };

  const handleSilentJoin = async (room: LiveRoomItem) => {
    setActionLoading(`${room.id}-join`);
    try {
      if (lkRoom) {
        await lkRoom.disconnect();
        setLkRoom(null);
      }

      // Request join token from admin API
      const res = await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/rooms/${room.id}/join-token`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!data.success || !data.token) {
        throw new Error(data.error || 'Failed to obtain LiveKit join token');
      }

      const client = new Room({
        adaptiveStream: true,
        dynacast: true
      });

      client.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio && audioRef.current) {
          track.attach(audioRef.current);
          audioRef.current.volume = isMuted ? 0 : volume;
          audioRef.current.play().catch(() => {});
        }
      });

      client.on(RoomEvent.DataReceived, (payload: Uint8Array) => {
        try {
          const str = new TextDecoder().decode(payload);
          const parsed = JSON.parse(str);
          if (parsed.type === 'mushaf-sync') {
            setMushafState({
              surah: parsed.surah,
              ayah: parsed.ayah,
              page: parsed.page,
              verseKey: parsed.verseKey
            });
          } else if (parsed.type === 'quran-page-updated') {
            setMushafState(prev => ({ ...(prev || {}), page: parsed.pageNumber }));
          }
        } catch {
          // Ignore malformed data channel payloads
        }
      });

      client.on(RoomEvent.Disconnected, () => {
        setActiveAudioRoom(null);
        setLkRoom(null);
        setMushafState(null);
      });

      await client.connect(data.serverUrl || 'wss://peesapp-v7mat64q.livekit.cloud', data.token);

      setLkRoom(client);
      setActiveAudioRoom(room);

      toast({
        title: 'Silently Joined Room',
        description: `Connected to "${room.title}" as hidden audio auditor.`,
      });
    } catch (e: unknown) {
      toast({
        title: 'Silent Join Failed',
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const sleepAllMutation = useMutation({
    mutationFn: async () => {
      const data = await adminPost<{ success?: boolean; error?: string }>(
        '/api/v1/admin/rooms/sleep-all',
      );
      if (!data.success) {
        throw new Error(data.error || 'Failed to sleep streams');
      }
      return data;
    },
    onMutate: () => setActionLoading('sleep-all'),
    onSuccess: async () => {
      toast({
        title: 'Idle Streams Put to Sleep',
        description: 'All background WebRTC sessions have been cleanly put to sleep.',
      });
      if (lkRoom) {
        await handleLeaveSilent();
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.roomsOverview() }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] }),
      ]);
    },
    onError: (e: unknown) => {
      toast({
        title: 'Failed to Sleep Streams',
        description: e instanceof Error ? e.message : 'Failed to sleep streams',
        variant: 'destructive',
      });
    },
    onSettled: () => setActionLoading(null),
  });

  const handleSleepAll = () => {
    sleepAllMutation.mutate();
  };

  const streamActionMutation = useMutation({
    mutationFn: async (vars: {
      roomId: string;
      action: 'wake' | 'sleep' | 'pause' | 'resume';
    }) => {
      const data = await adminPost<{ success?: boolean; error?: string }>(
        `/api/v1/admin/rooms/${vars.roomId}/${vars.action}`,
      );
      if (!data.success) {
        throw new Error(data.error || 'Failed action');
      }
      return vars;
    },
    onMutate: (vars) => setActionLoading(`${vars.roomId}-${vars.action}`),
    onSuccess: async (vars) => {
      toast({
        title: 'Action Successful',
        description: `Room stream action '${vars.action}' triggered.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.roomsOverview() }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] }),
      ]);
    },
    onError: (e: unknown) => {
      toast({
        title: 'Action Failed',
        description: e instanceof Error ? e.message : 'Failed action',
        variant: 'destructive',
      });
    },
    onSettled: () => setActionLoading(null),
  });

  const handleStreamAction = (
    roomId: string,
    action: 'wake' | 'sleep' | 'pause' | 'resume',
  ) => {
    streamActionMutation.mutate({ roomId, action });
  };

  const provisionCountryMutation = useMutation({
    mutationFn: async (countryCode: string) =>
      adminPost<{ success?: boolean; message?: string }>(
        '/api/v1/admin/rooms/seed-country',
        { countryCode },
      ),
    onSuccess: async (data) => {
      if (data.success) {
        toast({
          title: 'Provisioning Dispatched',
          description: data.message,
        });
        setSeedCountryInput('');
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: adminQueryKeys.roomsOverview() }),
          queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] }),
        ]);
      }
    },
    onError: (e: unknown) => {
      toast({
        title: 'Provisioning failed',
        description: e instanceof Error ? e.message : 'Provisioning failed',
        variant: 'destructive',
      });
    },
  });

  const handleProvisionCountry = () => {
    if (!seedCountryInput || seedCountryInput.trim().length !== 2) {
      toast({
        title: 'Invalid ISO Code',
        description: 'Please enter a valid 2-letter country code (e.g. SA, NG, GB).',
        variant: 'destructive',
      });
      return;
    }
    provisionCountryMutation.mutate(seedCountryInput.trim().toUpperCase());
  };

  return (
    <div className="space-y-6">
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cold-Start Rooms</CardTitle>
            <Radio className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.coldStartRooms ?? 550}</div>
            <p className="text-xs text-muted-foreground mt-1">Seeded Platform Bot Rooms</p>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">User-Hosted Rooms</CardTitle>
            <Users className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.userHostedRooms ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Community Created Rooms</p>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active WebRTC Streams</CardTitle>
            <Volume2 className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeStreams ?? 0}</div>
            <p className="text-xs text-emerald-500 font-medium mt-1">
              {stats?.playingStreams ?? 0} streaming audio live
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Idle Sleeping Rooms</CardTitle>
            <Moon className="h-4 w-4 text-indigo-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.sleepingStreams ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">0% CPU / Sub-second instant wake</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Control Bar */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Origin Segmentation Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground me-1">Origin:</span>
              <Button
                variant={originFilter === 'COLD_START' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setOriginFilter('COLD_START')}
                className="gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Cold-Start Bots
              </Button>
              <Button
                variant={originFilter === 'USER' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setOriginFilter('USER')}
                className="gap-1.5"
              >
                <Users className="h-3.5 w-3.5" />
                Community Rooms
              </Button>
              <Button
                variant={originFilter === 'ALL' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setOriginFilter('ALL')}
              >
                All Rooms
              </Button>
            </div>

            {/* Quick Provisioning */}
            <div className="flex items-center gap-2">
              <Input
                placeholder="Country Code (e.g. SA, NG)"
                value={seedCountryInput}
                onChange={(e) => setSeedCountryInput(e.target.value.toUpperCase())}
                maxLength={2}
                className="w-40 h-8 text-xs font-mono uppercase"
              />
              <Button size="sm" variant="secondary" onClick={handleProvisionCountry} className="gap-1.5 h-8">
                <Plus className="h-3.5 w-3.5" />
                Seed Country
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search room title or reciter..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ps-9 h-9 text-xs"
              />
            </div>

            <Select value={countryFilter} onValueChange={setCountryFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Filter by Country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Countries</SelectItem>
                <SelectItem value="SA">🇸🇦 Saudi Arabia (SA)</SelectItem>
                <SelectItem value="EG">🇪🇬 Egypt (EG)</SelectItem>
                <SelectItem value="NG">🇳🇬 Nigeria (NG)</SelectItem>
                <SelectItem value="ID">🇮🇩 Indonesia (ID)</SelectItem>
                <SelectItem value="PK">🇵🇰 Pakistan (PK)</SelectItem>
                <SelectItem value="TR">🇹🇷 Turkey (TR)</SelectItem>
                <SelectItem value="AE">🇦🇪 United Arab Emirates (AE)</SelectItem>
                <SelectItem value="GB">🇬🇧 United Kingdom (GB)</SelectItem>
                <SelectItem value="US">🇺🇸 United States (US)</SelectItem>
                <SelectItem value="CA">🇨🇦 Canada (CA)</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Filter by Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Rooms Table / Grid */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Live Room Catalog</CardTitle>
            <CardDescription className="text-xs">
              Showing {rooms.length} of {totalCount} matching rooms
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSleepAll}
              disabled={actionLoading === 'sleep-all'}
              className="gap-1.5 h-8 text-xs border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
            >
              <Moon className="h-3.5 w-3.5" />
              Sleep All Idle Streams
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void overviewQuery.refetch();
                void roomsQuery.refetch();
              }}
              className="gap-1.5 h-8"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${overviewQuery.isFetching || roomsQuery.isFetching ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
              <RefreshCw className="h-4 w-4 animate-spin text-primary" />
              Loading real-time room telemetries...
            </div>
          ) : rooms.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No rooms found matching the selected filters.
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {rooms.map((room) => {
                const isColdStart = room.liveSessionConfig?.originType === 'COLD_START' || room.audioConfig?.isGuidedReciter;
                const reciter = room.liveSessionConfig?.reciterName || 'Sheikh Mishary Alafasy';
                const country = room.audioConfig?.countryName || room.audioConfig?.countryCode || 'Global';
                const isCurrentlyAuditing = activeAudioRoom?.id === room.id;

                return (
                  <div key={room.id} className="py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span dir="auto" className="font-medium text-sm text-foreground">{room.title}</span>
                        {isColdStart ? (
                          <Badge variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                            🤖 Cold-Start Bot
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20">
                            👤 Community Host
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px]">
                          {room.roomType}
                        </Badge>
                        {isColdStart ? (
                          room.participantCount > 0 ? (
                            <Badge className="text-[10px] bg-emerald-600 text-white gap-1 animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              Live ({room.participantCount} joined)
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-400 border-indigo-500/20 gap-1">
                              <Moon className="h-2.5 w-2.5" />
                              Idle / Paused
                            </Badge>
                          )
                        ) : (
                          <Badge
                            variant={room.status === 'active' ? 'default' : 'outline'}
                            className={`text-[10px] capitalize ${room.status === 'active' ? 'bg-emerald-600 text-white' : ''}`}
                          >
                            {room.status}
                          </Badge>
                        )}
                        {isCurrentlyAuditing && (
                          <Badge className="text-[10px] bg-sky-500 text-white animate-pulse gap-1">
                            <Headphones className="h-3 w-3" />
                            Auditing Now
                          </Badge>
                        )}
                      </div>

                      <p dir="auto" className="text-xs text-muted-foreground line-clamp-1">{room.subtitle}</p>

                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span dir="auto">🎙️ {reciter}</span>
                        <span>•</span>
                        <span>🌍 {country}</span>
                        <span>•</span>
                        <span>📖 Pages {room.liveSessionConfig?.readingFrom || 1}–{room.liveSessionConfig?.readingTo || 604}</span>
                      </div>
                    </div>

                    {/* Operational Controls */}
                    <div className="flex items-center gap-1.5 self-end md:self-center shrink-0">
                      {isCurrentlyAuditing || room.participantCount > 0 ? (
                        <>
                          {/* Silent Debug Join (Only for ongoing rooms) */}
                          <Button
                            size="sm"
                            variant={isCurrentlyAuditing ? "default" : "outline"}
                            className={`h-8 text-xs gap-1.5 ${isCurrentlyAuditing ? 'bg-sky-600 hover:bg-sky-500 text-white' : 'border-sky-500/30 text-sky-500 hover:bg-sky-500/10'}`}
                            disabled={actionLoading === `${room.id}-join`}
                            onClick={() => isCurrentlyAuditing ? handleLeaveSilent() : handleSilentJoin(room)}
                          >
                            <Headphones className="h-3.5 w-3.5" />
                            {isCurrentlyAuditing ? "Stop Audit" : "Silent Join"}
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs gap-1"
                            disabled={actionLoading === `${room.id}-sleep`}
                            onClick={() => handleStreamAction(room.id, 'sleep')}
                          >
                            <Moon className="h-3 w-3 text-indigo-400" />
                            Sleep
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs gap-1"
                            disabled={actionLoading === `${room.id}-pause`}
                            onClick={() => handleStreamAction(room.id, 'pause')}
                          >
                            <Pause className="h-3 w-3 text-amber-500" />
                            Pause
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs gap-1"
                            disabled={actionLoading === `${room.id}-resume`}
                            onClick={() => handleStreamAction(room.id, 'resume')}
                          >
                            <Volume2 className="h-3 w-3 text-sky-500" />
                            Resume
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground italic px-2">
                          Idle (Auto-wakes on join)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hidden audio element for browser WebRTC playback */}
      <audio ref={audioRef} autoPlay className="hidden" />

      {/* Floating Silent Auditing Console */}
      <AnimatePresence>
        {activeAudioRoom && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-4 start-4 end-4 md:start-72 md:end-8 z-50 bg-card/95 border border-sky-500/40 shadow-2xl backdrop-blur-xl rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center h-10 w-10 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 shrink-0">
                <Headphones className="h-5 w-5" />
                <span className="absolute -top-1 -end-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span dir="auto" className="font-semibold text-sm text-foreground">{activeAudioRoom.title}</span>
                  <Badge variant="outline" className="text-[10px] bg-sky-500/10 text-sky-400 border-sky-500/30">
                    Silent Audit
                  </Badge>
                  {mushafState?.page && (
                    <Badge variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-400">
                      Page {mushafState.page}
                    </Badge>
                  )}
                  {mushafState?.verseKey && (
                    <Badge variant="secondary" className="text-[10px] bg-amber-500/10 text-amber-400">
                      Ayah {mushafState.verseKey}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Reciter: {activeAudioRoom.liveSessionConfig?.reciterName || 'Sheikh Mishary Alafasy'} • LiveKit WebRTC
                </p>
              </div>
            </div>

            {/* Audio Controls */}
            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
              <div className="flex items-center gap-2 bg-secondary/40 px-3 py-1.5 rounded-lg border border-border/30">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={isMuted || volume === 0 ? "Unmute room audio" : "Mute room audio"}
                  className="h-6 w-6"
                  onClick={() => setIsMuted(!isMuted)}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-destructive" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-foreground" />
                  )}
                </Button>
                <input
                  type="range"
                  aria-label="Room audio volume"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    setVolume(parseFloat(e.target.value));
                    setIsMuted(false);
                  }}
                  className="w-20 h-1.5 bg-border rounded-lg appearance-none cursor-pointer accent-sky-500"
                />
              </div>

              {/* Stream Remote Actions */}
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1"
                disabled={actionLoading === `${activeAudioRoom.id}-sleep`}
                onClick={() => handleStreamAction(activeAudioRoom.id, 'sleep')}
              >
                <Moon className="h-3 w-3 text-indigo-400" />
                Sleep
              </Button>

              <Button
                size="sm"
                variant="destructive"
                className="h-8 text-xs gap-1.5"
                onClick={handleLeaveSilent}
              >
                <X className="h-3.5 w-3.5" />
                Leave
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default GlobalRoomsAdmin;
