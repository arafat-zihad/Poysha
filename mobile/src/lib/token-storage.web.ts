// The browser build is a layout preview. Keep preview credentials in memory.
let token: string | null = null;
export const loadToken = async () => token;
export const saveToken = async (value: string) => { token = value; };
export const removeToken = async () => { token = null; };
