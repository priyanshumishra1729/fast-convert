
import { NavLink } from "react-router-dom";
import { FileText } from "lucide-react";
import "./Navbar.css";

const tools = [
  { name: "Merge PDF", path: "/merge-pdf" },
  { name: "Split PDF", path: "/split-pdf" },
  { name: "Compress PDF", path: "/compress-pdf" },
  { name: "PDF to DOC", path: "/pdf-to-doc" },
  { name: "PNG to JPG", path: "/png-to-jpg" },
];

function Navbar() {
  return (
    <header className="navbar">
      <NavLink to="/" end className="navbar-brand">
        <span className="navbar-logo">
          <FileText size={25} strokeWidth={2.2} />
        </span>
        <span className="navbar-brand-name">
          Fast<strong>Convert</strong>
        </span>
      </NavLink>

      <nav className="navbar-links">
        {tools.map((tool) => (
          <NavLink
            key={tool.path}
            to={tool.path}
            className={({ isActive }) =>
              `navbar-link ${isActive ? "active" : ""}`
            }
          >
            {tool.name}
          </NavLink>
        ))}

        <span className="navbar-coming-soon">
          DOC to PDF <span>V2</span>
        </span>
      </nav>
    </header>
  );
}

export default Navbar;
