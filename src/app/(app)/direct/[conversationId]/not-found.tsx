// Shown with HTTP 404 for a conversation that does not exist, an id that cannot be one, or one the
// signed-in user is not in (the three look the same).
export default function ConversationNotFound() {
  return (
    <div className="mx-auto w-full max-w-[600px] p-6">
      <h1 className="text-[length:var(--font-size-xl)] font-bold">ページが見つかりません</h1>
      <p className="mt-2 text-text-secondary">
        リンクが間違っているか、この会話を見る権限がありません。
      </p>
      <a
        href="/direct"
        className="mt-4 inline-block min-h-[var(--tap-min)] py-3 font-bold underline"
      >
        メッセージへ戻る
      </a>
    </div>
  );
}
