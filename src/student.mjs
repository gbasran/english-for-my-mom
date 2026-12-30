// Who the app is for. What stands here fits any Punjabi speaker who is new to English on the phone. The people it really runs for are
// described in private settings (STUDENT, a JSON text with any of these keys), so that nothing about them stands in the code.
export const student = {
  // for the one who writes the lessons
  about: 'The learner: a grown woman whose first language is Punjabi, new to English on the phone. A capable adult. Take no English word for granted, not even a small one.',
  // for the voice teacher
  who: 'a Punjabi-speaking woman who wants to become really good at English for everyday life. She is a capable adult.',
  reading: 'Do not take reading English for granted. Never ask her to read or spell unless the lesson is about that.',
  lost: 'The app may be new to her.',
  // for the helper behind the help button
  help: 'The student is a grown Punjabi woman and the app may be new to her.',
  // the woman in the pictures
  drawn: 'a Punjabi woman, one long black braid',
  // where a day begins and ends for the daily limits
  zone: 'UTC',
};
export function describe(settings) {
  let more = {};
  try { more = JSON.parse(settings || '{}') ?? {}; } catch { console.error('STUDENT is not JSON, the general description is used'); }
  for (const k of Object.keys(student)) if (typeof more[k] === 'string' && more[k].trim()) student[k] = more[k];
  try { new Intl.DateTimeFormat('en', { timeZone: student.zone }); } catch { student.zone = 'UTC'; }
}
