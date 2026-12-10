/* 3 Handcrafted Taiko Songs with Multi-Track Synth Arrangement & 4-Difficulty Beatmaps */

(() => {
  // Helper: parse compact pattern strings per bar (8 or 16 subdivisions per 4-beat bar)
  // Symbols: 'd'=don, 'k'=ka, 'D'=bigDon, 'K'=bigKa, 'r'=start drumroll (2 beats), '.'=rest
  function buildNotesFromBars(bpm, leadInSec, bars, goGoRanges) {
    const beatSec = 60 / bpm;
    const notes = [];
    let id = 1;

    bars.forEach((barStr, barIdx) => {
      const clean = barStr.replace(/\s+/g, '');
      const steps = clean.length; // 8 (eighth notes) or 16 (sixteenth notes)
      const stepBeats = 4 / steps;

      for (let s = 0; s < steps; s++) {
        const ch = clean[s];
        if (ch === '.' || ch === '-') continue;

        const beatPos = barIdx * 4 + s * stepBeats;
        const time = leadInSec + beatPos * beatSec;

        if (ch === 'r' || ch === 'R') {
          // Drumroll bar spanning 2 beats ('r') or 3.5 beats ('R')
          const durBeats = ch === 'R' ? 3.5 : 1.75;
          notes.push({
            id: id++,
            type: 'roll',
            time,
            endTime: time + durBeats * beatSec,
            hits: 0,
            judged: false
          });
        } else {
          const map = { d: 'don', k: 'ka', D: 'bigDon', K: 'bigKa' };
          const type = map[ch];
          if (type) {
            notes.push({
              id: id++,
              type,
              time,
              judged: false
            });
          }
        }
      }
    });

    const totalBars = bars.length;
    const duration = leadInSec + (totalBars * 4 + 4) * beatSec;
    const goGoWindows = goGoRanges.map(([startBar, endBar]) => ({
      start: leadInSec + startBar * 4 * beatSec,
      end: leadInSec + endBar * 4 * beatSec
    }));

    return { notes, duration, goGoWindows };
  }

  // ==================== SONG 1: 祭典花火 (126 BPM, Festive Japanese Matsuri) ====================
  const MATSURI_MELODY = [
    // Intro (bars 0..3) - Japanese Yo scale (D, E, G, A, B, D)
    [74, 0, 76, 0, 79, 0, 81, 0],
    [83, 0, 81, 0, 79, 0, 76, 0],
    [74, 0, 79, 0, 81, 83, 86, 0],
    [83, 81, 79, 76, 74, 0, 0, 0],
    // Verse (bars 4..11)
    [74, 74, 76, 79, 81, 0, 79, 0],
    [76, 76, 79, 81, 83, 0, 81, 0],
    [86, 0, 83, 81, 79, 76, 79, 81],
    [74, 0, 76, 79, 76, 0, 0, 0],
    [74, 74, 76, 79, 81, 0, 83, 0],
    [86, 86, 83, 81, 79, 0, 81, 0],
    [83, 81, 79, 76, 79, 81, 83, 0],
    [86, 0, 83, 0, 81, 0, 0, 0],
    // Go-Go Chorus 1 (bars 12..19)
    [86, 0, 86, 83, 81, 83, 86, 0],
    [88, 0, 86, 83, 81, 0, 79, 0],
    [81, 83, 86, 83, 81, 79, 76, 79],
    [81, 0, 83, 0, 86, 0, 0, 0],
    [86, 86, 88, 86, 83, 81, 79, 81],
    [83, 0, 86, 83, 81, 0, 79, 0],
    [76, 79, 81, 83, 86, 83, 81, 79],
    [74, 0, 79, 0, 86, 0, 0, 0],
    // Bridge / Drumroll showcase (bars 20..23)
    [74, 0, 79, 0, 81, 0, 79, 0],
    [76, 0, 81, 0, 83, 0, 81, 0],
    [79, 81, 83, 86, 88, 86, 83, 81],
    [86, 0, 0, 0, 86, 0, 0, 0],
    // Final Go-Go Chorus (bars 24..31)
    [86, 0, 86, 83, 81, 83, 86, 0],
    [88, 0, 86, 83, 81, 0, 79, 0],
    [81, 83, 86, 88, 91, 88, 86, 83],
    [86, 0, 83, 0, 81, 0, 0, 0],
    [86, 86, 88, 86, 83, 81, 79, 81],
    [83, 86, 88, 86, 83, 81, 79, 76],
    [74, 76, 79, 81, 83, 86, 88, 91],
    [86, 0, 86, 0, 86, 0, 0, 0]
  ];

  const MATSURI_BASS = [
    50, 47, 43, 45,
    50, 43, 45, 50,
    50, 43, 45, 50,
    43, 45, 47, 50,
    43, 45, 50, 50,
    50, 47, 43, 45,
    43, 45, 47, 50,
    43, 45, 47, 50
  ];

  function getMatsuriBars(diff) {
    if (diff === 'easy') {
      return [
        'd...d...', 'k...k...', 'd...k...', 'D.......',
        'd...d...', 'k...d...', 'd...k...', 'd.......',
        'd...d...', 'k...k...', 'd.k.d...', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd...k...', 'd.k.d...', 'D.......',
        'r.......', 'd...k...', 'r.......', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd.k.d.k.', 'd...d...', 'D...D...'
      ];
    }
    if (diff === 'normal') {
      return [
        'd.d.k...', 'k.k.d...', 'd.k.d.k.', 'D...K...',
        'd.d.k.d.', 'k.k.d.k.', 'd.k.d.d.', 'D.......',
        'd.d.k.d.', 'd.k.k.d.', 'd.k.d.k.', 'D...r...',
        'D.k.d.k.', 'd.d.k.d.', 'd.k.d.k.', 'D...K...',
        'd.d.k.d.', 'k.d.k.d.', 'd.k.d.d.', 'D...D...',
        'r...k...', 'd.k.d.k.', 'R.......', 'D...D...',
        'D.k.d.k.', 'd.d.k.d.', 'd.k.k.d.', 'D...K...',
        'd.d.k.d.', 'k.d.k.d.', 'd.d.k.k.', 'D.k.D...'
      ];
    }
    if (diff === 'hard') {
      return [
        'd.ddk.d.', 'k.kkd.k.', 'ddk.ddk.', 'D..kK...',
        'ddk.ddk.', 'kkd.ddk.', 'd.k.ddk.', 'D.k.d...',
        'ddk.ddk.', 'dkdkd.k.', 'ddkkddk.', 'D...r...',
        'D.kkddk.', 'ddk.kkd.', 'dkdkddk.', 'D.k.K.d.',
        'ddkkddk.', 'kkddk.d.', 'dkdkddkk', 'D.d.D...',
        'r...ddk.', 'dkdkddk.', 'R.......', 'D.k.D...',
        'D.kkddk.', 'ddk.kkd.', 'dkdkddkk', 'D.k.K.d.',
        'ddkkddk.', 'dkdkdkdk', 'ddd.kkk.', 'D.d.D...'
      ];
    }
    // oni (16th-note subdivisions!)
    return [
      'd.d.ddk.d.k.d...', 'k.k.kkd.k.d.k...', 'ddk.ddk.ddkkd.k.', 'D...k.d.K...d...',
      'ddk.ddk.dkdkd.k.', 'kkd.kkd.dkdkk.d.', 'ddkkddkkd.k.ddk.', 'D.k.d.k.D.......',
      'ddk.ddk.ddkkdkdk', 'kkd.ddk.dkdkddk.', 'ddkkddkkdkdkddk.', 'D...k.d.r.......',
      'D.kkddk.ddkkddk.', 'ddk.kkd.dkdkddkk', 'dkdkddkkdkdkddk.', 'D.k.K.d.D.k.d...',
      'ddkkddkkdkdkddk.', 'kkddkkddk.d.kkd.', 'dkdkddkkddkkdkdk', 'D.d.k.k.D...D...',
      'r.......ddkkddk.', 'dkdkddkkdkdkddk.', 'R...............', 'D.k.d.k.D...D...',
      'D.kkddk.ddkkddkk', 'ddk.kkd.dkdkddkk', 'dkdkddkkdkdkddkk', 'D.k.K.d.D.k.K...',
      'ddkkddkkdkdkddkk', 'dkdkdkdkddkkddkk', 'ddddkkkkddddkkkk', 'D.k.d.k.D...D...'
    ];
  }

  // ==================== SONG 2: 霓虹疾走 (148 BPM, Upbeat Electro Anime Pop) ====================
  const NEON_MELODY = [
    [76, 0, 79, 83, 88, 0, 83, 79],
    [76, 0, 79, 83, 86, 0, 83, 0],
    [72, 0, 76, 79, 83, 0, 79, 76],
    [74, 76, 79, 81, 83, 0, 0, 0],
    // Verse
    [83, 0, 81, 79, 76, 0, 79, 81],
    [83, 83, 81, 79, 76, 0, 0, 0],
    [79, 0, 76, 74, 72, 0, 74, 76],
    [79, 0, 81, 0, 83, 0, 0, 0],
    [83, 0, 86, 83, 81, 79, 76, 79],
    [81, 0, 83, 81, 79, 0, 0, 0],
    [76, 79, 81, 83, 86, 83, 81, 79],
    [83, 0, 86, 0, 88, 0, 0, 0],
    // Go-Go Chorus 1
    [88, 0, 88, 86, 83, 0, 86, 88],
    [91, 0, 88, 86, 83, 0, 79, 0],
    [84, 86, 88, 86, 84, 83, 81, 79],
    [83, 0, 86, 0, 88, 0, 0, 0],
    [88, 88, 91, 88, 86, 83, 81, 83],
    [86, 0, 88, 86, 83, 0, 79, 0],
    [79, 81, 83, 86, 88, 86, 83, 81],
    [83, 0, 88, 0, 91, 0, 0, 0],
    // Bridge
    [76, 0, 79, 0, 83, 0, 86, 0],
    [84, 0, 83, 0, 81, 0, 79, 0],
    [79, 81, 83, 86, 88, 91, 93, 95],
    [91, 0, 0, 0, 88, 0, 0, 0],
    // Final Go-Go Chorus
    [88, 0, 88, 86, 83, 0, 86, 88],
    [91, 0, 88, 86, 83, 0, 79, 0],
    [84, 86, 88, 91, 93, 91, 88, 86],
    [88, 0, 86, 0, 83, 0, 0, 0],
    [88, 88, 91, 88, 86, 83, 81, 83],
    [86, 88, 91, 88, 86, 83, 81, 79],
    [76, 79, 83, 86, 88, 91, 93, 95],
    [88, 0, 91, 0, 95, 0, 0, 0]
  ];

  const NEON_BASS = [
    40, 40, 48, 50,
    40, 40, 48, 50,
    45, 47, 48, 50,
    48, 50, 45, 47,
    48, 50, 45, 47,
    40, 48, 45, 47,
    48, 50, 45, 47,
    48, 50, 47, 40
  ];

  function getNeonBars(diff) {
    if (diff === 'easy') {
      return [
        'd...k...', 'd...k...', 'd...d...', 'D.......',
        'd...k...', 'd...d...', 'k...k...', 'D.......',
        'd...k...', 'd...k...', 'd.k.d...', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd...k...', 'd.k.d...', 'D.......',
        'r.......', 'd...k...', 'r.......', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd.k.d.k.', 'd...d...', 'D...D...'
      ];
    }
    if (diff === 'normal') {
      return [
        'd.k.d.k.', 'd.d.k...', 'k.k.d.k.', 'D...K...',
        'd.d.k.d.', 'k.d.k.d.', 'd.k.k.d.', 'D.......',
        'd.d.k.d.', 'k.k.d.k.', 'd.k.d.k.', 'D...r...',
        'D.k.d.k.', 'd.d.k.k.', 'd.k.d.k.', 'D...K...',
        'd.d.k.d.', 'k.k.d.d.', 'd.k.d.k.', 'D...D...',
        'r...d.k.', 'd.k.d.k.', 'R.......', 'D...D...',
        'D.k.d.k.', 'd.d.k.k.', 'd.k.d.d.', 'D...K...',
        'd.d.k.d.', 'k.d.k.d.', 'd.k.d.k.', 'D.k.D...'
      ];
    }
    if (diff === 'hard') {
      return [
        'ddk.ddk.', 'dkdkd.k.', 'kkd.ddk.', 'D.k.K...',
        'ddk.kkd.', 'dkdkddk.', 'ddkkd.k.', 'D.d.K...',
        'ddkkddk.', 'kkddkkd.', 'dkdkddkk', 'D...r...',
        'D.kkddk.', 'ddkkdkdk', 'ddk.kkd.', 'D.k.K.d.',
        'ddkkddkk', 'dkdkddk.', 'kkdddkdk', 'D.d.D...',
        'r...ddk.', 'dkdkddkk', 'R.......', 'D.k.D...',
        'D.kkddkk', 'ddkkdkdk', 'ddk.kkdd', 'D.k.K.d.',
        'ddkkddkk', 'dkdkdkdk', 'ddd.kkk.', 'D.k.D...'
      ];
    }
    return [
      'ddk.ddk.dkdkd.k.', 'ddkkddk.dkdkk.d.', 'kkd.kkd.ddk.ddk.', 'D.k.d.k.K...d...',
      'ddk.kkd.dkdkddk.', 'ddkkddkkdkdkd.k.', 'kkddkkdddkdkddk.', 'D.d.k.k.K.......',
      'ddkkddkkdkdkddk.', 'kkddkkdddkdkkkd.', 'dkdkddkkdkdkddkk', 'D...k.d.r.......',
      'D.kkddk.ddkkddkk', 'ddkkdkdkddkkdkdk', 'ddk.kkd.ddkkddk.', 'D.k.K.d.D.k.d...',
      'ddkkddkkdkdkddkk', 'dkdkddkkdkdkddk.', 'kkdddkdkddkkdkdk', 'D.d.k.k.D...D...',
      'r.......ddkkddkk', 'dkdkddkkdkdkddkk', 'R...............', 'D.k.d.k.D...D...',
      'D.kkddkkddkkddkk', 'ddkkdkdkddkkdkdk', 'ddk.kkddddkkddkk', 'D.k.K.d.D.k.K...',
      'ddkkddkkdkdkddkk', 'dkdkdkdkddkkddkk', 'ddddkkkkddddkkkk', 'D.k.d.k.D...D...'
    ];
  }

  // ==================== SONG 3: 紅蓮鬼太鼓 (172 BPM, Crimson Oni Boss) ====================
  const ONI_MELODY = [
    [76, 77, 81, 83, 84, 83, 81, 77],
    [76, 77, 81, 83, 88, 0, 84, 83],
    [81, 83, 84, 88, 89, 88, 84, 83],
    [88, 0, 83, 0, 76, 0, 0, 0],
    // Verse (Hirajoshi / Dramatic Minor)
    [76, 76, 77, 81, 83, 81, 77, 76],
    [77, 77, 81, 83, 84, 83, 81, 77],
    [81, 83, 84, 88, 84, 83, 81, 77],
    [76, 0, 81, 0, 83, 0, 0, 0],
    [84, 83, 81, 77, 76, 77, 81, 83],
    [84, 88, 89, 88, 84, 83, 81, 77],
    [76, 77, 81, 83, 84, 88, 89, 93],
    [95, 0, 93, 0, 88, 0, 0, 0],
    // Go-Go Oni Chorus 1
    [88, 88, 89, 88, 84, 83, 81, 83],
    [84, 84, 88, 84, 83, 81, 77, 76],
    [76, 81, 83, 84, 88, 89, 88, 84],
    [83, 0, 88, 0, 93, 0, 0, 0],
    [95, 93, 89, 88, 84, 83, 81, 83],
    [84, 88, 89, 93, 95, 93, 89, 88],
    [84, 83, 81, 77, 76, 81, 83, 88],
    [93, 0, 88, 0, 81, 0, 0, 0],
    // Bridge
    [76, 0, 81, 0, 84, 0, 88, 0],
    [89, 0, 88, 0, 84, 0, 83, 0],
    [81, 83, 84, 88, 89, 93, 95, 96],
    [95, 0, 0, 0, 93, 0, 0, 0],
    // Final Oni Chorus
    [88, 88, 89, 88, 84, 83, 81, 83],
    [84, 84, 88, 84, 83, 81, 77, 76],
    [76, 81, 83, 84, 88, 89, 93, 95],
    [96, 0, 95, 0, 93, 0, 0, 0],
    [95, 93, 89, 88, 84, 83, 81, 83],
    [84, 88, 89, 93, 95, 93, 89, 88],
    [81, 83, 84, 88, 89, 93, 95, 96],
    [93, 0, 93, 0, 93, 0, 0, 0]
  ];

  const ONI_BASS = [
    45, 45, 41, 40,
    45, 41, 43, 40,
    45, 41, 43, 40,
    45, 41, 43, 40,
    45, 41, 43, 45,
    45, 41, 43, 40,
    45, 41, 43, 40,
    45, 41, 40, 45
  ];

  function getOniBars(diff) {
    if (diff === 'easy') {
      return [
        'd...k...', 'd...k...', 'd.k.d...', 'D.......',
        'd...d...', 'k...k...', 'd...k...', 'D.......',
        'd.d.k...', 'k.k.d...', 'd.k.d...', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd...k...', 'd.k.d...', 'D.......',
        'r.......', 'd.k.d...', 'r.......', 'D.......',
        'D...k...', 'd...k...', 'd.d.k...', 'D.......',
        'd...k...', 'd.k.d.k.', 'd...d...', 'D...D...'
      ];
    }
    if (diff === 'normal') {
      return [
        'd.k.d.k.', 'd.d.k.d.', 'k.k.d.k.', 'D...K...',
        'd.d.k.d.', 'k.k.d.k.', 'd.k.d.d.', 'D.......',
        'd.d.k.k.', 'd.k.d.k.', 'd.d.k.d.', 'D...r...',
        'D.k.d.k.', 'd.d.k.d.', 'k.d.k.d.', 'D...K...',
        'd.d.k.k.', 'd.k.d.k.', 'd.d.k.d.', 'D...D...',
        'r...k.d.', 'd.k.d.k.', 'R.......', 'D...D...',
        'D.k.d.k.', 'd.d.k.k.', 'd.k.d.d.', 'D...K...',
        'd.d.k.d.', 'k.k.d.d.', 'd.k.d.k.', 'D.k.D...'
      ];
    }
    if (diff === 'hard') {
      return [
        'ddk.ddk.', 'kkd.ddk.', 'dkdkddk.', 'D.k.K...',
        'ddk.ddk.', 'kkd.kkd.', 'ddkkdkdk', 'D.d.K...',
        'ddkkddk.', 'dkdkddkk', 'kkdddkdk', 'D...r...',
        'D.kkddkk', 'ddk.kkdd', 'dkdkddkk', 'D.k.K.d.',
        'ddkkddkk', 'kkddkkdd', 'dkdkddkk', 'D.d.D...',
        'r...ddkk', 'dkdkddkk', 'R.......', 'D.k.D...',
        'D.kkddkk', 'ddkkdkdk', 'kkdddkdk', 'D.k.K.d.',
        'ddkkddkk', 'dkdkdkdk', 'ddddkkkk', 'D.d.D...'
      ];
    }
    return [
      'ddk.ddk.dkdkddk.', 'kkd.ddk.dkdkkkd.', 'dkdkddkkdkdkddk.', 'D.k.d.k.K...d...',
      'ddk.ddkkddk.kkd.', 'kkd.kkddkkd.ddk.', 'ddkkdkdkddkkdkdk', 'D.d.k.k.K.......',
      'ddkkddkkdkdkddkk', 'dkdkddkkdkdkddkk', 'kkdddkdkddkkdkdk', 'D...k.d.r.......',
      'D.kkddkkddkkddkk', 'ddk.kkddddk.kkdd', 'dkdkddkkdkdkddkk', 'D.k.K.d.D.k.K...',
      'ddkkddkkdkdkddkk', 'kkddkkdddkdkddkk', 'dkdkddkkddkkdkdk', 'D.d.k.k.D...D...',
      'r.......ddkkddkk', 'dkdkddkkdkdkddkk', 'R...............', 'D.k.d.k.D...D...',
      'D.kkddkkddkkddkk', 'ddkkdkdkddkkdkdk', 'kkdddkdkddkkdkdk', 'D.k.K.d.D.k.K...',
      'ddkkddkkdkdkddkk', 'dkdkdkdkddkkddkk', 'ddddkkkkddddkkkk', 'D.k.d.k.D...D...'
    ];
  }

  const SONGS = [
    {
      id: 'matsuri',
      title: '🏮 祭典花火',
      desc: '和風祭典五聲音階・歡樂入門首選',
      bpm: 126,
      style: 'matsuri',
      leadIn: 2.0,
      melody: MATSURI_MELODY,
      bass: MATSURI_BASS,
      goGoRanges: [[12, 20], [24, 32]],
      getBars: getMatsuriBars
    },
    {
      id: 'neon',
      title: '⚡ 霓虹疾走',
      desc: '動感電音節奏・暢快連打體驗',
      bpm: 148,
      style: 'neon',
      leadIn: 1.9,
      melody: NEON_MELODY,
      bass: NEON_BASS,
      goGoRanges: [[12, 20], [24, 32]],
      getBars: getNeonBars
    },
    {
      id: 'oni',
      title: '🔥 紅蓮鬼太鼓',
      desc: '高速疾風魔王曲・挑戰鬼級極限！',
      bpm: 172,
      style: 'oni',
      leadIn: 1.8,
      melody: ONI_MELODY,
      bass: ONI_BASS,
      goGoRanges: [[12, 20], [24, 32]],
      getBars: getOniBars
    }
  ];

  function buildBuiltInChart(song, diff) {
    const bars = song.getBars(diff);
    return buildNotesFromBars(song.bpm, song.leadIn, bars, song.goGoRanges);
  }

  window.TAIKO_SONGS = SONGS;
  window.buildBuiltInChart = buildBuiltInChart;
})();
