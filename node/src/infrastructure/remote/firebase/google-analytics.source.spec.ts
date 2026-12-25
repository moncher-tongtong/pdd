import type { GoogleAuth } from 'google-auth-library';
import { GoogleAnalyticsSource } from './google-analytics.source.js';

describe('GA4 리포트의 지표', () => {
  it('리포트의 이벤트마다 지표를 붙이고 리포트에 없는 이벤트는 0이에요', async () => {
    const report = {
      rows: [
        { dimensionValues: [{ value: 'hello_said' }], metricValues: [{ value: '120' }, { value: '31' }] },
      ],
    };
    const auth = { request: async () => ({ data: report }) } as unknown as GoogleAuth;
    expect(await new GoogleAnalyticsSource(auth, '123').read(['hello_said', 'item_bought'])).toEqual({
      hello_said: { '최근 7일 횟수': 120, '최근 7일 사용자': 31 },
      item_bought: { '최근 7일 횟수': 0, '최근 7일 사용자': 0 },
    });
  });

  it('물을 이벤트가 없으면 GA4에 묻지 않아요', async () => {
    expect(await new GoogleAnalyticsSource({} as GoogleAuth, '123').read([])).toEqual({});
  });
});
