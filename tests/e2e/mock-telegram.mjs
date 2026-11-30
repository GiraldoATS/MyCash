// Minimal fake Telegram Bot API for E2E runs (every method succeeds).
import { createServer } from "node:http";

const port = Number(process.env.MOCK_TELEGRAM_PORT ?? 3999);
const botInfo = {
  id: 1, is_bot: true, first_name: "MyCashBot", username: "cash_gira_bot",
  can_join_groups: false, can_read_all_group_messages: false, supports_inline_queries: false,
  can_connect_to_business: false, has_main_web_app: false,
};

createServer((req, res) => {
  const method = req.url?.split("/").pop() ?? "";
  const result = method === "getMe" ? botInfo : { message_id: 1, date: 0, chat: { id: 1, type: "private" }, text: "" };
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, result }));
}).listen(port, "127.0.0.1", () => console.log(`mock telegram on ${port}`));
