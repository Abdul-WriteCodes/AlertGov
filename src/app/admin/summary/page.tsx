import ReportBoard from "@/components/ReportBoard";

export const metadata = { title: "AlertGov: summary report" };

export default function AdminSummaryPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">GOVERNMENT ADMIN</span>
          <h1>Summary report</h1>
          <p>A short overview of the issues citizens have reported, across every department or for one. Use Download PDF to share it.</p>
        </div>
      </div>
      <ReportBoard view="admin" />
    </>
  );
}
