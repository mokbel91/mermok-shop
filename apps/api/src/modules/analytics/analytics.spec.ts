import { AnalyticsService } from './analytics.service';

const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('analytics: who is counted', () => {
  it('counts a normal browser', () => {
    expect(AnalyticsService.countable({ 'user-agent': chrome })).toBe(true);
  });
  it('skips bots, crawlers, link previews and test browsers', () => {
    for (const ua of ['Googlebot/2.1', 'facebookexternalhit/1.1', 'WhatsApp/2.23', 'curl/8.4', 'Mozilla/5.0 HeadlessChrome/131', 'Mozilla/5.0 Playwright', '']) {
      expect(AnalyticsService.countable({ 'user-agent': ua })).toBe(false);
    }
  });
  it('respects Do Not Track and Global Privacy Control', () => {
    expect(AnalyticsService.countable({ 'user-agent': chrome, dnt: '1' })).toBe(false);
    expect(AnalyticsService.countable({ 'user-agent': chrome, 'sec-gpc': '1' })).toBe(false);
  });
});
