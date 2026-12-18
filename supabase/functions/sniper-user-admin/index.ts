import { createClient } from "npm:@supabase/supabase-js@2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOGIN_DOMAIN = "users.sniper.invalid";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
function normalizePhone(value: unknown): string {
  let phone = String(value ?? "").trim().replace(/[\s().-]/g, "");
  if (/^01[0125]\d{8}$/.test(phone)) phone = "+20" + phone.slice(1);
  else if (/^20[0-9]{8,13}$/.test(phone)) phone = "+" + phone;
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("أدخل رقم هاتف صحيحًا بصيغة دولية، مثال: +2010XXXXXXXX");
  }
  return phone;
}
function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join("");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) return reply(401, { error: "Authentication required" });
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return reply(401, { error: "Invalid session" });
    const actor = authData.user;
    const body = await req.json();
    const orgId = String(body.org_id ?? "").trim();
    const action = String(body.action ?? "");
    if (!orgId) return reply(400, { error: "org_id is required" });
    if (!["list", "create", "set_access"].includes(action)) return reply(400, { error: "Unsupported action" });
    const { data: actorMemberships, error: membershipError } = await admin
      .from("org_memberships").select("role").eq("org_id", orgId).eq("user_id", actor.id);
    if (membershipError) throw membershipError;
    if (!actorMemberships?.some((item: { role: string }) => ["owner", "admin"].includes(item.role))) {
      return reply(403, { error: "Only the organization owner or admin may manage users" });
    }
    if (action === "list") {
      const { data: memberships, error } = await admin.from("org_memberships")
        .select("id,user_id,role,branch_id,created_at").eq("org_id", orgId).order("created_at", { ascending: true });
      if (error) throw error;
      const users = await Promise.all((memberships ?? []).map(async (membership: any) => {
        const { data, error: userError } = await admin.auth.admin.getUserById(membership.user_id);
        if (userError || !data.user) {
          return { membership_id: membership.id, user_id: membership.user_id, role: membership.role,
            branch_id: membership.branch_id, created_at: membership.created_at, email: "", username: "", display_name: "", phone: "" };
        }
        const meta = data.user.user_metadata ?? {};
        return {
          membership_id: membership.id, user_id: membership.user_id, role: membership.role,
          branch_id: membership.branch_id, created_at: membership.created_at,
          email: data.user.email ?? "", username: String(meta.username ?? ""),
          display_name: String(meta.display_name ?? ""), phone: String(meta.phone ?? ""),
          access_mode: String(data.user.app_metadata?.access_mode ?? "full"),
        };
      }));
      return reply(200, { users });
    }
    if (action === "set_access") {
      const targetUserId = String(body.user_id ?? "").trim();
      const nextAccessMode = String(body.access_mode ?? "");
      if (!targetUserId || !["tracking", "full"].includes(nextAccessMode)) {
        return reply(400, { error: "user_id and a valid access_mode are required" });
      }
      if (targetUserId === actor.id) return reply(400, { error: "لا يمكن تغيير نطاق وصول حسابك من هذه الشاشة" });
      const { data: targetMemberships, error: targetMembershipError } = await admin
        .from("org_memberships").select("role").eq("org_id", orgId).eq("user_id", targetUserId);
      if (targetMembershipError) throw targetMembershipError;
      if (!targetMemberships?.length) return reply(404, { error: "المستخدم غير موجود داخل هذه المؤسسة" });
      if (targetMemberships.some((item: { role: string }) => item.role === "owner")) {
        return reply(403, { error: "لا يمكن تغيير صلاحية المالك" });
      }
      if (targetMemberships.some((item: { role: string }) => item.role === "admin") &&
          !actorMemberships.some((item: { role: string }) => item.role === "owner")) {
        return reply(403, { error: "المالك فقط يستطيع تغيير صلاحية مدير آخر" });
      }
      const { data: targetAuth, error: targetAuthError } = await admin.auth.admin.getUserById(targetUserId);
      if (targetAuthError || !targetAuth.user) return reply(404, { error: "تعذر العثور على حساب المستخدم" });
      const { error: updateError } = await admin.auth.admin.updateUserById(targetUserId, {
        app_metadata: { ...(targetAuth.user.app_metadata ?? {}), access_mode: nextAccessMode },
      });
      if (updateError) throw updateError;
      return reply(200, { success: true, user_id: targetUserId, access_mode: nextAccessMode, requires_relogin: true });
    }
    const username = String(body.username ?? "").trim().toLowerCase();
    const displayName = String(body.display_name ?? "").trim();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) {
      return reply(400, { error: "اسم المستخدم يجب أن يكون 3–32 حرفًا إنجليزيًا أو رقمًا، ويمكن استخدام . _ -" });
    }
    if (!displayName || displayName.length > 100) return reply(400, { error: "أدخل اسم المستخدم الكامل" });
    let phone = "";
    try { phone = normalizePhone(body.phone); }
    catch (error) { return reply(400, { error: error instanceof Error ? error.message : "رقم الهاتف غير صحيح" }); }
    const branchId = body.branch_id ? String(body.branch_id) : null;
    if (branchId) {
      const { data: branch, error } = await admin.from("branches")
        .select("id").eq("id", branchId).eq("org_id", orgId).eq("is_active", true).maybeSingle();
      if (error) throw error;
      if (!branch) return reply(400, { error: "الفرع المحدد غير موجود أو غير نشط" });
    }
    const email = username + "@" + LOGIN_DOMAIN;
    const password = generatePassword();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { username, display_name: displayName, phone },
      app_metadata: { access_mode: "tracking" },
    });
    if (createError || !created.user) return reply(400, { error: createError?.message ?? "تعذر إنشاء الحساب" });
    const { data: membership, error: insertError } = await admin.from("org_memberships").insert({
      org_id: orgId, user_id: created.user.id, role: "sales", branch_id: branchId,
    }).select("id").single();
    if (insertError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply(400, { error: insertError.message });
    }
    return reply(200, {
      success: true, membership_id: membership.id, user_id: created.user.id,
      username, display_name: displayName, phone, password, access_mode: "tracking", role: "sales",
    });
  } catch (error) {
    console.error("sniper-user-admin:", error);
    return reply(500, { error: error instanceof Error ? error.message : "Unexpected server error" });
  }
});
