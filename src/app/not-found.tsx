import Link from "next/link";
import { CarMark } from "./icons.tsx";

export default function NotFound() {
  return (
    <div className="narrow card empty">
      <CarMark size={48} />
      <h1>Link not found</h1>
      <p>Check that you opened the complete link.</p>
      <Link href="/" className="button">
        Back to the start
      </Link>
    </div>
  );
}
