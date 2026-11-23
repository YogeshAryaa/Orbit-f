import axios from 'axios';
const TOKEN_KEY='orbit_chat_token';
export const tokenStore={get:()=>sessionStorage.getItem(TOKEN_KEY),set:(v)=>v?sessionStorage.setItem(TOKEN_KEY,v):sessionStorage.removeItem(TOKEN_KEY)};
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'http://localhost:5000/api',timeout:20000,headers:{Accept:'application/json'}});
api.interceptors.request.use(config=>{const token=tokenStore.get();if(token)config.headers.Authorization=`Bearer ${token}`;return config;});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const endpoint = String(error?.config?.url || '');
    const isLogin = endpoint.includes('/auth/login');
    const isRegistration = endpoint.includes('/auth/register');
    const hasSession = Boolean(tokenStore.get());

    // A failed login should also discard a stale saved token. Otherwise the app
    // can keep making protected requests with the old session after returning
    // the user to the sign-in form.
    if (status === 401 && (hasSession && (!isRegistration || isLogin))) {
      tokenStore.set(null);
      window.dispatchEvent(new CustomEvent('chat:session-expired'));
    }

    return Promise.reject(error);
  }
);
export const unwrap=(r)=>r?.data?.data ?? r?.data;
export const errorMessage=(e)=>e?.response?.data?.message||e?.response?.data?.error||e?.message||'Something went wrong';
