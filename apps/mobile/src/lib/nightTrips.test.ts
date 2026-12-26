import { firstDay, nightWords } from './nightTrips';

const at = (day: number, time: string) => Date.parse(`2026-12-${day}T${time}:00+08:00`);
const first = at(27, '05:47');

it('says so at night, with the day of the first trips', () => {
  expect(nightWords('Bird Paradise', first, at(26, '23:40'))).toEqual({
    title: "That's a wrap for tonight 🌙", text: 'No more buses or trains to Bird Paradise. First trips tomorrow:',
  });
  expect(nightWords('Bird Paradise', first, at(27, '00:30')).text).toMatch('No more buses or trains to Bird Paradise. First trips this morning:');
});

it('has other words before dawn and by day', () => {
  expect(nightWords('Bird Paradise', first, at(27, '04:45')).title).toBe("You're up before the buses 🌅");
  expect(nightWords('Bird Paradise', first, at(26, '15:00'))).toEqual({
    title: 'Nothing running right now', text: 'No buses or trains to Bird Paradise at this hour. First trips tomorrow:',
  });
});

it('tells today from tomorrow in Singapore', () => {
  expect(firstDay(first, at(26, '23:59'))).toBe('tomorrow');
  expect(firstDay(first, at(27, '00:01'))).toBe('today');
});
