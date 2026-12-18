import IssuesBoard from "@/components/IssuesBoard";

export default function Home() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PUBLIC ISSUES</span>
          <h1>What is being reported, and what is being fixed</h1>
          <p>
            Many reports about the same problem are grouped into one issue. Demo data only: AlertGov is not connected to any
            government system, and routing shown here is simulated.
          </p>
        </div>
      </div>
      <IssuesBoard />
    </>
  );
}
