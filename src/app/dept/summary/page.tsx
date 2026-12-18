import ReportBoard from "@/components/ReportBoard";

export const metadata = { title: "AlertGov: summary report" };

export default function DeptSummaryPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAFF</span>
          <h1>Summary report</h1>
          <p>A short overview of the issues routed to your department. Use Download PDF to share it.</p>
        </div>
      </div>
      <ReportBoard view="dept" />
    </>
  );
}
