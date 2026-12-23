"use client";

import { useParams } from "next/navigation";
import { FirstAccessFlow } from "@/components/first-access-flow";

export default function PrimeiroAcessoTokenPage() {
  const params = useParams<{ token: string }>();
  return <FirstAccessFlow token={params.token} />;
}
