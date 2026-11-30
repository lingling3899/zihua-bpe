/* Google Identity Services · 管理員登入 Client ID
 *
 * 喺 Google Cloud Console 建立「OAuth 2.0 用戶端 ID」（網頁應用程式），
 * 授權的 JavaScript 來源（Authorized JavaScript origins）請至少加：
 *   https://lingling3899.github.io
 * （本機測試可另加 http://localhost:8766）
 *
 * 核准管理員電郵（喺 admin-auth.js 核對，唔分大小寫）：
 *   cherry3899@gmail.com
 *   lingling3899@gmail.com
 *
 * 將 Client ID 填入下面字串。留空時會暫時顯示核准電郵入口，以免鎖死管理員；
 * 填好並部署後，會改為真正 Google 登入掣，臨時入口會自動消失。
 */
window.ZIHUA_GOOGLE_CLIENT_ID = "";
