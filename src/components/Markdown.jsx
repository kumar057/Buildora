import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Raw HTML is not rendered, and images are dropped so answers cannot load remote content.
export default function Markdown({ text }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}
        components={{ a: ({ href, children }) => <a href={href} rel="noopener noreferrer" target={href?.startsWith('#') ? undefined : '_blank'}>{children}</a> }}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
