import AdminBoard from "@/components/AdminBoard";

export const metadata = { title: "AlertGov admin" };

export default function AdminPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">GOVERNMENT ADMIN</span>
          <h1>Admin</h1>
          <p>Every agency with its issues and complaints. Admins can mark any issue as resolved.</p>
        </div>
      </div>
      <AdminBoard />
    </>
  );
}
