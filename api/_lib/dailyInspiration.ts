export interface DailyInspirationEntry {
  dateKey: string;
  title: string;
  badgeText: string;
  arabicText: string;
  quote: string;
  source: string;
  mentorInsight: string;
}

interface DailyInspirationTemplate {
  title: string;
  badgeText: string;
  arabicText: string;
  quote: string;
  source: string;
  mentorInsight: string;
}

const DAILY_INSPIRATIONS: readonly DailyInspirationTemplate[] = [
  {
    title: 'Ease After Every Hardship',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    quote: 'For indeed, with hardship will be ease. Indeed, with hardship will be ease.',
    source: 'Surah Ash-Sharh 94:5-6',
    mentorInsight: 'Take comfort in Allah’s promise that relief walks alongside every trial, never far behind.',
  },
  {
    title: 'Hearts at Peace in Remembrance',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    quote: 'Unquestionably, by the remembrance of Allah do hearts find rest and tranquility.',
    source: 'Surah Ar-Ra’d 13:28',
    mentorInsight: 'Pause between tasks for a quiet subhanAllah or one slow page of Quran to recenter your heart.',
  },
  {
    title: 'No Soul Burdened Beyond Capacity',
    badgeText: 'QURAN REMINDER',
    arabicText: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    quote: 'Allah does not burden any soul beyond what it has the capacity to bear.',
    source: 'Surah Al-Baqarah 2:286',
    mentorInsight: 'Whatever rests on your shoulders today, Allah has already placed strength inside you to carry it.',
  },
  {
    title: 'Remember Me, I Will Remember You',
    badgeText: 'QURAN REMINDER',
    arabicText: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    quote: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    source: 'Surah Al-Baqarah 2:152',
    mentorInsight: 'Gratitude transforms ordinary moments into quiet worship throughout your day.',
  },
  {
    title: 'Actions Are Judged by Intentions',
    badgeText: 'PROPHETIC WISDOM',
    arabicText: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    quote: 'Verily, actions are only by intentions, and every person shall have only that which they intended.',
    source: 'Sahih al-Bukhari #1',
    mentorInsight: 'Renew your niyyah before reading, working, or serving family so your entire day earns reward.',
  },
  {
    title: 'Most Beloved Deeds Are Consistent',
    badgeText: 'PROPHETIC WISDOM',
    arabicText: 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ',
    quote: 'The most beloved deeds to Allah are those done consistently, even if they are small.',
    source: 'Sahih al-Bukhari #6464',
    mentorInsight: 'Even ten verses daily builds an unshakeable bond with the Book of Allah over time.',
  },
  {
    title: 'Reliance Upon Allah',
    badgeText: 'QURAN REMINDER',
    arabicText: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    quote: 'And whoever relies upon Allah — then He is sufficient for him.',
    source: 'Surah At-Talaq 65:3',
    mentorInsight: 'Put in your sincerest effort, then entrust outcomes wholeheartedly to Ar-Razzaq.',
  },
  {
    title: 'Allah Is Near to the Supplicant',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    quote: 'When My servants ask you concerning Me — indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.',
    source: 'Surah Al-Baqarah 2:186',
    mentorInsight: 'No dua is ever too quiet or too broken; speak to your Lord honestly right where you are.',
  },
  {
    title: 'Mercy Encompasses All Things',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ',
    quote: 'My mercy encompasses all things.',
    source: 'Surah Al-A’raf 7:156',
    mentorInsight: 'Approach Allah with hope even on days you fall short; His mercy vastly outpaces your slips.',
  },
  {
    title: 'Seek Help Through Patience & Prayer',
    badgeText: 'QURAN REMINDER',
    arabicText: 'وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ',
    quote: 'And seek help through patience and prayer.',
    source: 'Surah Al-Baqarah 2:45',
    mentorInsight: 'When decisions feel heavy, stand for two unhurried rak’ahs before reaching for answers.',
  },
  {
    title: 'The Best Among You',
    badgeText: 'PROPHETIC WISDOM',
    arabicText: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    quote: 'The best of you are those who learn the Quran and teach it to others.',
    source: 'Sahih al-Bukhari #5027',
    mentorInsight: 'Share one meaningful verse or reflection in your circle today; teaching multiplies the barakah.',
  },
  {
    title: 'Gratitude Multiplies Blessings',
    badgeText: 'QURAN REMINDER',
    arabicText: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    quote: 'If you are grateful, I will surely increase you in favor.',
    source: 'Surah Ibrahim 14:7',
    mentorInsight: 'Name three quiet blessings from this morning before checking your next notification.',
  },
  {
    title: 'Humility & Remembrance Dawn to Dusk',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'وَاذْكُر رَّبَّكَ فِي نَفْسِكَ تَضَرُّعًا وَخِيفَةً',
    quote: 'And remember your Lord within yourself in humility and in awe, in the mornings and the evenings.',
    source: 'Surah Al-A’raf 7:205',
    mentorInsight: 'Brief morning and evening adhkar anchor your spiritual rhythm no matter how busy life grows.',
  },
  {
    title: 'Kindness Adorns Every Matter',
    badgeText: 'PROPHETIC WISDOM',
    arabicText: 'إِنَّ الرِّفْقَ لَا يَكُونُ فِي شَيْءٍ إِلَّا زَانَهُ',
    quote: 'Gentleness is not found in anything except that it beautifies it.',
    source: 'Sahih Muslim #2594',
    mentorInsight: 'Lead with gentleness toward yourself and the people sharing your home and circles today.',
  },
  {
    title: 'A Guiding Light Upon Light',
    badgeText: 'QURAN REMINDER',
    arabicText: 'نُورٌ عَلَىٰ نُورٍ ۗ يَهْدِي اللَّهُ لِنُورِهِ مَن يَشَاءُ',
    quote: 'Light upon light. Allah guides to His light whom He wills.',
    source: 'Surah An-Nur 24:35',
    mentorInsight: 'Open the Mushaf for quiet contemplation; each verse studied peels back darkness from the heart.',
  },
  {
    title: 'Never Despair of Allah’s Mercy',
    badgeText: 'DAILY REFLECTION',
    arabicText: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ',
    quote: 'Do not despair of the mercy of Allah.',
    source: 'Surah Az-Zumar 39:53',
    mentorInsight: 'A sincere return erases yesterday’s weight and begins a fresh page immediately.',
  },
];

function formatUtcDateKey(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function hashDateSeed(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function normalizeDailyDateKey(raw?: string | null): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return formatUtcDateKey(new Date());
}

export function resolveDailyInspiration(rawDateKey?: string | null): DailyInspirationEntry {
  const dateKey = normalizeDailyDateKey(rawDateKey);
  const idx = hashDateSeed(dateKey) % DAILY_INSPIRATIONS.length;
  const item = DAILY_INSPIRATIONS[idx];
  return {
    dateKey,
    ...item,
  };
}
