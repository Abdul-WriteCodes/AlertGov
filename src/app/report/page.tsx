import ReportForm from "@/components/ReportForm";

export default function ReportPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">CITIZEN REPORT</span>
          <h1>Report a problem</h1>
          <p>Works on a weak connection: your report is saved on this phone and sent when you are online.</p>
        </div>
      </div>
      <ReportForm />
    </>
  );
}
