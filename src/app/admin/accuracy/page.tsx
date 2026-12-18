import AccuracyBoard from "@/components/AccuracyBoard";

export const metadata = { title: "AlertGov: AI accuracy" };

export default function AccuracyPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">GOVERNMENT ADMIN</span>
          <h1>How well is the AI routing?</h1>
          <p>Each time you reassign an issue, AlertGov keeps what the AI chose first. This page turns those corrections into numbers you can act on.</p>
        </div>
      </div>
      <AccuracyBoard />
    </>
  );
}
