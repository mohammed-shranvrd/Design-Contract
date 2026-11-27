// Public, safe client configuration. The publishable key is intended for the
// browser; the service-role key is NEVER used here and never reaches the client.
export const SUPABASE_URL = "https://zxaxsunlfhgiwaysblhz.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_Sh-UYIC7yzWxRwjpYasQPg_NtgOwDfZ";

export const FN = {
  client: `${SUPABASE_URL}/functions/v1/client`,
  provider: `${SUPABASE_URL}/functions/v1/provider`,
};

export const APP_NAME = "قرارداد طراحی";
