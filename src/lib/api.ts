import { FN } from "../config";

export async function callProvider(payload: Record<string, unknown>, jwt: string): Promise<any> {
  const res = await fetch(FN.provider, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function callClient(payload: Record<string, unknown>): Promise<any> {
  const res = await fetch(FN.client, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}
