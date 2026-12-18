import StaffBoard from "@/components/StaffBoard";

export default function DeptPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAFF</span>
          <h1>Department dashboard</h1>
          <p>Issues routed to your agency. Update their status as the work moves forward.</p>
        </div>
      </div>
      <StaffBoard mode="dept" />
    </>
  );
}
