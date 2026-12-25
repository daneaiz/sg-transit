import { clockText, noticeNow } from './notice';

const at = (s: string) => Date.parse(`2027-01-${s}:00+08:00`);
const notice = (from: string, until: string) => ({ from: `2027-01-${from}:00+08:00`, until: `2027-01-${until}:00+08:00` });
const night = notice('10T00:00', '10T05:00');
const title = (n: ReturnType<typeof notice>, now: string) => noticeNow([n], at(now))?.title;

describe('noticeNow', () => {
  it('shows from the evening before', () => {
    expect(noticeNow([night], at('09T17:59'))).toBeNull();
    expect(noticeNow([night], at('09T18:00'))).toEqual({
      id: `${night.from}|soon`, on: false, title: 'Bus times may be missing tonight',
      text: 'LTA maintenance, 12:00\u00a0am to 5:00\u00a0am.',
    });
  });
  it('says when it ends while it is on, then goes', () => {
    expect(noticeNow([night], at('10T00:00'))).toEqual({
      id: `${night.from}|on`, on: true, title: 'Bus times may be missing',
      text: 'LTA maintenance until 5:00\u00a0am. Trips and XP still work.',
    });
    expect(noticeNow([night], at('10T04:59'))?.on).toBe(true);
    expect(noticeNow([night], at('10T05:00'))).toBeNull();
  });
  it('is still tonight after midnight', () => {
    expect(title(notice('10T02:00', '10T05:00'), '09T17:00')).toBeUndefined();
    expect(title(notice('10T02:00', '10T05:00'), '10T01:00')).toBe('Bus times may be missing tonight');
  });
  it('names the day of one in the daytime', () => {
    expect(title(notice('10T14:00', '10T16:00'), '09T18:00')).toBe('Bus times may be missing tomorrow');
    expect(title(notice('10T14:00', '10T16:00'), '10T09:00')).toBe('Bus times may be missing today');
    expect(title(notice('10T23:00', '11T04:00'), '09T20:00')).toBe('Bus times may be missing tomorrow');
    expect(title(notice('10T23:00', '11T04:00'), '10T09:00')).toBe('Bus times may be missing tonight');
  });
  it('dates an end more than a day away', () => {
    expect(noticeNow([notice('10T00:00', '12T05:00')], at('10T01:00'))?.text)
      .toBe('LTA maintenance until 5:00\u00a0am, 12 Jan. Trips and XP still work.');
  });
  it('moves on to the next one, and skips times it cannot read', () => {
    const next = notice('11T00:00', '11T05:00');
    expect(noticeNow([night, next], at('10T19:00'))?.id).toBe(`${next.from}|soon`);
    expect(noticeNow([{ from: 'soon', until: 'later' }], at('10T19:00'))).toBeNull();
    expect(noticeNow([], at('10T19:00'))).toBeNull();
  });
});

describe('clockText', () => {
  it('tells noon from midnight', () => {
    expect([clockText(at('10T00:00')), clockText(at('10T12:30')), clockText(at('10T23:05'))])
      .toEqual(['12:00\u00a0am', '12:30\u00a0pm', '11:05\u00a0pm']);
  });
});
