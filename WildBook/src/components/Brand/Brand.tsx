import './Brand.css';

/**
 * Brand wordmark — matches the book cover: "TentNo" in the surrounding text
 * colour with a gold "9". Use this everywhere the brand name is shown so the
 * treatment stays consistent across the site. It renders inline and inherits
 * the parent's font size/family, so only the colour of the "9" changes.
 */
export default function Brand() {
  return (
    <>
      TentNo<span className="brand-9">9</span>
    </>
  );
}
