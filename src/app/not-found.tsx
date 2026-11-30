import { Compass } from "lucide-react";
import type { Metadata } from "next";
import { ErrorView } from "@/components/care/ErrorView";

export const metadata: Metadata = { title: "Halaman nggak ketemu · Rehat" };

export default function NotFound() {
  return (
    <ErrorView code="404" icon={Compass} title="Halaman nggak ketemu">
      Mungkin alamatnya salah ketik atau halamannya udah pindah. Data latihan
      kamu aman.
    </ErrorView>
  );
}
