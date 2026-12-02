import { BUSINESS, noticeIsDraft } from "../../lib/business.ts";

export const metadata = { title: "Privacy notice - Car Quote Compare" };

// States what the software does. It is not legal advice and has not had a legal review.
export default function PrivacyPage() {
  return (
    <div className="narrow stack">
      <h1>Privacy notice</h1>
      {noticeIsDraft() && (
        <p className="notice">Draft. The bracketed details are missing and this text has not been legally reviewed.</p>
      )}
      <p>{BUSINESS.name} runs this service.</p>
      <h2>What we collect</h2>
      <p>
        Your name, mobile number, email address and city, the car you want, whether you need finance, and any car you want
        to exchange. We also keep your network address for a short time to limit misuse.
      </p>
      <h2>Why</h2>
      <p>To ask dealers in your city for quotes, to show them to you, and to email you about them.</p>
      <h2>Who sees it</h2>
      <p>
        Dealers see your first name, the car details, whether you need finance and your exchange car. They do not get your
        phone number or email address from us. Our administrator sees everything you submit. Our hosting, database and
        email providers process it for us.
      </p>
      <p>Anyone you give your comparison link to can see the car details and the quotes, but not your contact details.</p>
      <h2>How long we keep it</h2>
      <p>{BUSINESS.retention}.</p>
      <h2>Your choices</h2>
      <p>
        To see, correct or delete your details, or to withdraw your agreement, write to {BUSINESS.contactEmail}.
      </p>
    </div>
  );
}
