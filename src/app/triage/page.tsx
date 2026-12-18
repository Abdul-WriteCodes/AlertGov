import StaffBoard from "@/components/StaffBoard";

export default function TriagePage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAFF</span>
          <h1>Triage queue</h1>
          <p>Issues the system was unsure about: low confidence or jurisdiction uncertain.</p>
        </div>
      </div>
      <StaffBoard mode="triage" />
    </>
  );
}
