// What Magic Bridge says aloud. Sentences leave out the puzzle's numbers, which are always on screen,
// so one recording fits every bridge. Only the example, which never changes, names its numbers.
export const BRIDGE_TRANSCRIPTS = {
  'example-plank': 'הנה קרש באורך שמונה.',
  'example-cover': 'מכסים אותו בקרש באורך חמש.',
  'example-left': 'נשאר חלק באורך שלוש.',
  'example-fit': 'והוא מתאים בדיוק לגשר!',
  'add-one': 'איזה קרש ישלים את הגשר?',
  'add-two': 'אילו שני קרשים ישלימו את הגשר?',
  'add-three': 'אילו שלושה קרשים ישלימו את הגשר?',
  'too-long': 'הקרש ארוך מדי. נסו קרש קצר יותר.',
  'too-short': 'הקרש קצר מדי. נסו קרש ארוך יותר.',
  swap: 'נסו להחליף קרש אחד.',
  subtract: 'באיזה קרש נכסה, כדי שהחלק שנשאר יתאים לגשר?',
  'left-too-long': 'נשאר יותר מדי. נסו מספר גדול יותר.',
  'left-too-short': 'נשאר פחות מדי. נסו מספר קטן יותר.',
  exact: 'בדיוק!',
  'cheer-1': 'נבט בדרך לאדווה!',
  'cheer-2': 'ממשיכים יחד!',
  'cheer-3': 'בדרך לזוהר!',
  done: 'שלושה גשרים, שלושה כוכבים!',
};

const GUIDANCE = 'Speak the exact game instruction to a young child, warm and playful, at a natural pace, with no added words.';

export const bridgeAudioClips = () => Object.entries(BRIDGE_TRANSCRIPTS)
  .map(([id, transcript]) => ({ relativePath: `${id}.mp3`, transcript, guidance: GUIDANCE }));
