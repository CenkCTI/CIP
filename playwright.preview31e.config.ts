import {defineConfig} from "@playwright/test";
export default defineConfig({
 testDir:"./e2e",testMatch:"preview31e-ach.spec.ts",workers:1,timeout:60000,
 use:{baseURL:"http://127.0.0.1:3100",browserName:"chromium",trace:"retain-on-failure",screenshot:"only-on-failure"},
 webServer:{command:"npm run dev -- --hostname 127.0.0.1 --port 3100",url:"http://127.0.0.1:3100/preview31-demo?method=ach",reuseExistingServer:false,timeout:120000},
});
