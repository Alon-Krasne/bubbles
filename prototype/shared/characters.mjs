// Every profile character. Art lives in src/assets/characters/<id>/<id>_<pose>.webp.
// `gender` picks the Hebrew grammar the games use when they address the child.
export const CHARACTERS = Object.freeze({
  girl: { emoji: '👧', label: 'ילדה', gender: 'female' },
  boy: { emoji: '👦', label: 'ילד', gender: 'male' },
  princess: { emoji: '🌸', label: 'נסיכה', gender: 'female' },
  dinosaur: { emoji: '🫧', label: 'דינוזאור', gender: 'male' },
  puppy: { emoji: '🐶', label: 'כלבלב', gender: 'male' },
  kitten: { emoji: '🐱', label: 'חתלתולה', gender: 'female' },
  bunny: { emoji: '🐰', label: 'ארנב', gender: 'male' },
  unicorn: { emoji: '🦄', label: 'חד קרן', gender: 'female' },
});
