import { sendDueTomorrowNotifications } from "@/features/notifications/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const result = await sendDueTomorrowNotifications();
    return Response.json({ ok: true, ...result });
  } catch (error) {
    console.error("[due-reminders-cron]", error);
    return Response.json(
      { error: "Could not process due-date reminders." },
      { status: 500 },
    );
  }
}
