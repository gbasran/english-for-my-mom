// What is on each screen. Amrita's helper reads this when she asks in her own words what to do, and names the button that helps.
const HOME = { home: 'ਘਰ, top left: back to the first screen. Nothing is lost, the lesson goes on later where it was' };
const EARS = { listen: 'ਸੁਣੋ: hear the sentence again', slow: 'ਹੌਲੀ ਸੁਣੋ: hear it slowly' };
const MIC = 'the yellow microphone at the bottom: only when no bell comes';
export const SCREENS = {
  home: { what: 'The first screen. The big yellow button starts or goes on with the lesson of today. Nothing can be broken.', buttons: { gold: 'the big yellow button ਸ਼ੁਰੂ ਕਰੋ or ਅੱਗੇ ਚੱਲੋ: today\'s lesson', talk: 'ਅੰਮ੍ਰਿਤਾ ਨਾਲ ਗੱਲ: a live talk with Amrita about anything', mine: 'ਮੇਰੇ ਵਾਕ: her cards and saved words', cloth: 'ਮੇਰੀ ਫੁਲਕਾਰੀ: all lessons as flowers, and her level' } },
  why: { what: 'A picture and a voice explain the idea of the lesson. She only looks and listens, then goes on.', buttons: { gold: 'the yellow button ਅੱਗੇ: go on', picture: 'the picture: hear it again', ...HOME } },
  hear: { what: 'She hears an English sentence and presses the picture that fits it. After a wrong picture she just tries another one.', buttons: { ...EARS, picture: 'the pictures: press the one that fits', gold: 'the yellow button ਅੱਗੇ: go on, it comes after the right picture', ...HOME } },
  say: { what: 'She hears an English sentence. Then a bell rings and the phone listens by itself: she says the same sentence. She does not have to press anything. Words that were wrong turn pink, and she says the sentence again.', buttons: { mic: MIC, ...EARS, gold: 'the yellow button ਅੱਗੇ: go on, it comes after the sentence', ...HOME } },
  read: { what: 'She reads an English word aloud after the bell. The big letters on top show the sound to look for.', buttons: { mic: MIC, ...EARS, gold: 'the yellow button ਅੱਗੇ: go on', ...HOME } },
  yours: { what: 'A question about her own life. After the bell she answers in English in her own words. The beginning of the answer is on the screen. Mistakes are fine, she is shown the right way.', buttons: { mic: MIC, gold: 'the yellow button ਅੱਗੇ: go on, it comes after the answer', ...HOME } },
  review: { what: 'A sentence she learned earlier. The Punjabi is on the screen, and after the bell she says it in English.', buttons: { show: 'ਵਾਕ ਵਿਖਾਓ: show the English sentence', mic: MIC, gold: 'the yellow button ਅੱਗੇ: go on', ...HOME } },
  check: { what: 'Four minutes that find out where to begin. No exam. She presses the picture that fits, or answers in English after the bell. She may skip anything.', buttons: { mic: MIC, picture: 'the pictures: press the one that fits', skip: 'the button at the very bottom: skip this one', gold: 'the yellow button: go on', ...HOME } },
  talkto: { what: 'She chooses what to talk about with Amrita, or starts the talk that ends the lesson.', buttons: { gold: 'the yellow button: start the talk', picture: 'the pictures: choose what the talk is about', ...HOME } },
  cloth: { what: 'Her phulkari. Every lesson is a flower. Pressing a flower opens that lesson again. Her level is below.', buttons: HOME },
  mine: { what: 'Her cards from talks with Amrita and the words she saved.', buttons: HOME },
};
// Mostly not in Latin letters: then she spoke Punjabi, whichever script the ear chose for it.
export const notEnglish = t => { const all = String(t).match(/\p{L}/gu) ?? [], latin = all.filter(c => /\p{Script=Latin}/u.test(c)).length; return all.length > 2 && latin < all.length / 2; };
