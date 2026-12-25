import type { GoogleAuth } from 'google-auth-library';
import {
  type EventMetrics,
  MetricSource,
} from '../../../features/event-metric/interfaces/metric-source.interface.js';

/** 지표를 셈하는 기간이에요. 오늘을 넣어 며칠 전부터 셈할지예요. */
const REPORT_DAYS = 7;

/** 이벤트마다 물을 GA4 지표와 맵 화면에 보일 이름이에요. */
const REPORT_METRICS = [
  { name: 'eventCount', label: `최근 ${REPORT_DAYS}일 횟수` },
  { name: 'totalUsers', label: `최근 ${REPORT_DAYS}일 사용자` },
] as const;

/** `runReport`의 답에서 지표를 읽는 데 쓰는 칸만 적었어요. 행마다 이벤트 이름과 물은 차례대로의 지표 값이에요. */
interface Report {
  rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
}

/** 리포트에서 이벤트마다 지표를 꺼내요. 리포트에 없는 이벤트는 그 기간에 한 번도 남지 않은 것이라 0이에요. */
function eventMetrics(report: Report, keys: string[]): EventMetrics {
  const rows = new Map(
    (report.rows ?? []).map((row) => [
      row.dimensionValues[0].value,
      row.metricValues.map((value) => Number(value.value)),
    ]),
  );
  return Object.fromEntries(
    keys.map((key) => [
      key,
      Object.fromEntries(REPORT_METRICS.map(({ label }, index) => [label, rows.get(key)?.[index] ?? 0])),
    ]),
  );
}

/** GA4 Data API의 `runReport`로 이벤트 이름마다 지난 며칠의 지표를 물어요. 물을 이벤트가 없으면 묻지 않아요. */
export class GoogleAnalyticsSource extends MetricSource {
  constructor(
    private readonly auth: GoogleAuth,
    private readonly propertyId: string,
  ) {
    super();
  }

  async read(keys: string[]): Promise<EventMetrics> {
    if (!keys.length) return {};
    const { data } = await this.auth.request<Report>({
      url: `https://analyticsdata.googleapis.com/v1beta/properties/${this.propertyId}:runReport`,
      method: 'POST',
      data: {
        dateRanges: [{ startDate: `${REPORT_DAYS}daysAgo`, endDate: 'today' }],
        dimensions: [{ name: 'eventName' }],
        metrics: REPORT_METRICS.map(({ name }) => ({ name })),
        dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: keys } } },
      },
    });
    return eventMetrics(data, keys);
  }
}
