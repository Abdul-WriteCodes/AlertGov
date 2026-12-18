import StaffRequests from "@/components/StaffRequests";

export const metadata = { title: "AlertGov: staff requests" };

export default function AdminRequestsPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">GOVERNMENT ADMIN</span>
          <h1>Staff requests</h1>
          <p>People who asked for officer access. Approve each one into a single department, or decline.</p>
        </div>
      </div>
      <StaffRequests />
    </>
  );
}
