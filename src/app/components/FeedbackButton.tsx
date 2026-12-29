import { useState } from "react";
import { HelpButton } from "@/app/components/HelpWindow";
import { feedbackIssueUrl, feedbackText, type ChimeFeedback } from "@/app/feedback";
import { useLanguage } from "@/i18n/language";

type Props = { readonly seed: number | null; readonly story?: ChimeFeedback | undefined };

function FeedbackDraft({ seed, story }: Props) {
  const english = useLanguage() === "en";
  const [original, setOriginal] = useState(false);
  const context = original ? undefined : story;
  return <>
    {story !== undefined && <label className="inline-check">
      <input type="checkbox" checked={original} onChange={event => setOriginal(event.target.checked)} />
      {english ? "Report Original stay instead" : "改为反馈「原版入住」"}
    </label>}
    <p>{english ? "Only the text below goes into the public GitHub draft. Review it before opening GitHub. An account is needed to post."
      : "下方是将带到 GitHub 的反馈草稿。请先检查内容，登录后可编辑再公开提交。"}</p>
    <p>{english ? "Your save, balance and play log are not uploaded automatically." : "不会自动上传存档、余额或操作记录。"}</p>
    <pre className="feedback-summary">{feedbackText(seed, context)}</pre>
    <a className="feedback-link" href={feedbackIssueUrl(seed, context)} target="_blank" rel="noopener noreferrer">到 GitHub 填写反馈</a>
  </>;
}

export function FeedbackButton(props: Props): React.JSX.Element {
  return <HelpButton title="反馈问题" trigger="反馈问题" className="guide-open-button">
    <FeedbackDraft {...props} />
  </HelpButton>;
}
