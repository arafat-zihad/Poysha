import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button, Card, Loading, PageHeading, Screen, Status } from "@/components/ui";
import { useProfile } from "@/features/profile";
import { useSession } from "@/features/session";
import { type AnalyticsReport, type AnalyticsRow, type DateRange, errorMessage, request, trackingPlatforms } from "@/lib/api";
import { colors, typography } from "@/theme";

const ranges: DateRange[] = [7, 30, 90];
const number = new Intl.NumberFormat("en-BD");
const shortDate = new Intl.DateTimeFormat("en-BD", { timeZone: "Asia/Dhaka", month: "short", day: "numeric" });
type Result = { report: AnalyticsReport } | { error: string };

function Trend({ report }: { report: AnalyticsReport }) {
  const { series, totalViews, change } = report;
  const peak = Math.max(1, ...(series?.map(({ views }) => views) ?? []));
  const highestDay = series?.reduce((best, next) => next.views > best.views ? next : best, { start: 0, views: 0 });
  return (
    <Card>
      <Text accessibilityRole="header" style={typography.heading}>Views over time</Text>
      <Text style={totalViews === null ? typography.muted : typography.number}>
        {totalViews === null ? "Total views unavailable" : number.format(totalViews)}
      </Text>
      {change !== null && <Text style={typography.muted}>
        {change > 0 ? "+" : ""}{change}% compared with the previous period
      </Text>}
      {series === null ? <Status message="Daily views are temporarily unavailable." /> : series.length === 0 ? (
        <Status message="No daily views for this period." />
      ) : (
        <>
          <View style={styles.chart} accessible accessibilityRole="image" accessibilityLabel={highestDay?.views
            ? `Daily views chart, peaking at ${number.format(highestDay.views)} on ${shortDate.format(highestDay.start)}`
            : "Daily views chart, zero views in this period"}>
            {series.map(({ start, views }, index) => (
              <View key={start} style={[styles.bar, {
                height: views === 0 ? 2 : Math.max(4, 104 * views / peak),
                backgroundColor: views === 0 ? colors.line : index === series.length - 1 ? colors.ink : colors.yellow,
              }]} />
            ))}
          </View>
          <View style={styles.dateLabels}>
            <Text style={typography.muted}>{shortDate.format(series[0].start)}</Text>
            <Text style={typography.muted}>{shortDate.format(series[series.length - 1].start)}</Text>
          </View>
          {totalViews === 0 && <Text style={typography.muted}>Share your page to start seeing views here.</Text>}
        </>
      )}
    </Card>
  );
}

function Breakdown({ rows, empty, platform = false }: { rows: AnalyticsRow[] | null; empty: string; platform?: boolean }) {
  if (rows === null) return <Status message="This report is temporarily unavailable." />;
  if (!rows.length) return <Text style={typography.muted}>{empty}</Text>;
  const maximum = Math.max(1, ...rows.map(({ views }) => views));
  return <View style={{ gap: 11 }}>
    {rows.slice(0, 5).map(({ key, views }) => {
      const title = (platform ? trackingPlatforms.find(({ id }) => id === key)?.label : undefined) ?? key;
      return (
        <View key={key} style={{ gap: 5 }} accessible accessibilityLabel={`${title}, ${number.format(views)} views`}>
          <View style={styles.breakdownRow}>
            <Text style={[typography.body, { flex: 1 }]}>{title}</Text>
            <Text style={typography.label}>{number.format(views)}</Text>
          </View>
          <View style={styles.track}><View style={[styles.fill, { width: `${100 * views / maximum}%` }]} /></View>
        </View>
      );
    })}
  </View>;
}

export default function Analytics() {
  const { live } = useProfile();
  const { session, endSession } = useSession();
  const token = session.state === "signedIn" ? session.token : null;
  const [days, setDays] = useState<DateRange>(7);
  const [group, setGroup] = useState<"sources" | "campaigns">("sources");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; value: Result }>();
  const key = `${live.username}:${days}:${revision}`;
  const current = result?.key === key ? result.value : undefined;
  const reload = () => setRevision((currentRevision) => currentRevision + 1);

  useFocusEffect(useCallback(() => {
    if (!token) return;
    const controller = new AbortController();
    request<AnalyticsReport>(`/analytics?days=${days}`, { token, signal: controller.signal })
      .then((report) => {
        if (!controller.signal.aborted) setResult({ key, value: { report } });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        endSession(token, error);
        setResult({ key, value: { error: errorMessage(error, "Could not load analytics.") } });
      });
    return () => controller.abort();
  }, [days, endSession, key, token]));

  const report = current && "report" in current ? current.report : undefined;
  return (
    <Screen tab>
      <PageHeading title="Analytics" description={`Traffic to @${live.username}’s page.`} />
      <View style={styles.segmented}>
        {ranges.map((range) => <Button label={`${range} days`} key={range} selected={days === range}
          onPress={() => setDays(range)} variant={days === range ? "dark" : "secondary"} style={styles.segment} />)}
      </View>
      {!current && <Card><Loading label="Loading analytics…" /></Card>}
      {current && "error" in current && <Card>
        <Text accessibilityRole="header" style={typography.heading}>Analytics unavailable</Text>
        <Status tone="error" message={current.error} />
        <Button label="Try again" icon="refresh-cw" onPress={reload} />
      </Card>}
      {report && <>
        <Trend report={report} />
        <Card>
          <Text accessibilityRole="header" style={typography.heading}>Top traffic sources</Text>
          <Breakdown rows={report.referrers} empty="No traffic sources for this period." />
        </Card>
      </>}
      <Card>
        <Text accessibilityRole="header" style={typography.heading}>Tracked links</Text>
        {report && <>
          <View style={styles.segmented}>
            <Button label="Platform" selected={group === "sources"} onPress={() => setGroup("sources")}
              variant={group === "sources" ? "dark" : "secondary"} style={styles.segment} />
            <Button label="Campaign" selected={group === "campaigns"} onPress={() => setGroup("campaigns")}
              variant={group === "campaigns" ? "dark" : "secondary"} style={styles.segment} />
          </View>
          <Breakdown rows={report.sharePerformance[group]} platform={group === "sources"}
            empty="No tracked visits in this period. Create a link to see how it performs." />
        </>}
        <Button label="Create tracking link" icon="link" onPress={() => router.push("/tracking-link")} />
      </Card>
      {report?.partial && <Status message="Some analytics reports are temporarily unavailable." />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  segment: { flexGrow: 1, paddingHorizontal: 10 },
  chart: { flexDirection: "row", alignItems: "flex-end", height: 108, gap: 1, borderBottomWidth: 1, borderColor: colors.line },
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  dateLabels: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  breakdownRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  track: { height: 5, borderRadius: 4, backgroundColor: colors.soft, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: colors.yellow },
});
