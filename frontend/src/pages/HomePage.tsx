
import { Link } from "react-router-dom";
import {
  Files,
  Scissors,
  FileDown,
  FileType,
  Image,
  ArrowRight,
  ShieldCheck,
  Zap,
  CloudUpload,
} from "lucide-react";

import "./HomePage.css";

const tools = [
  {
    title: "Merge PDF",
    description: "Combine multiple PDF files into one organized document.",
    path: "/merge-pdf",
    icon: Files,
    color: "blue",
    format: "PDF",
  },
  {
    title: "Split PDF",
    description: "Extract specific pages or split a PDF into separate files.",
    path: "/split-pdf",
    icon: Scissors,
    color: "purple",
    format: "PDF",
  },
  {
    title: "Compress PDF",
    description: "Reduce PDF file size while keeping documents easy to share.",
    path: "/compress-pdf",
    icon: FileDown,
    color: "orange",
    format: "PDF",
  },
  {
    title: "PDF to DOC",
    description: "Convert PDF documents into editable Word files.",
    path: "/pdf-to-doc",
    icon: FileType,
    color: "indigo",
    format: "PDF → DOCX",
  },
  {
    title: "PNG to JPG",
    description: "Convert PNG images into JPG format with adjustable quality.",
    path: "/png-to-jpg",
    icon: Image,
    color: "green",
    format: "PNG → JPG",
  },
];

function HomePage() {
  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero-content">
          <div className="home-eyebrow">
            <span className="home-eyebrow-dot" />
            SIMPLE. FAST. FREE.
          </div>

          <h1>
            Your files.
            <br />
            <span>Converted simply.</span>
          </h1>

          <p>
            Everything you need to manage PDF documents and images.
            Convert, organize, and optimize your files in just a few clicks.
          </p>

          <div className="home-hero-actions">
            <a href="#tools" className="home-primary-button">
              Explore all tools
              <ArrowRight size={18} />
            </a>

            <span className="home-no-account">
              No account required
            </span>
          </div>

          <div className="home-hero-trust">
            <span>
              <ShieldCheck size={16} />
              Simple file processing
            </span>
            <span>
              <Zap size={16} />
              Easy to use
            </span>
          </div>
        </div>

        <div className="home-hero-visual">
          <div className="home-visual-glow" />

          <div className="home-file-card home-file-card-back">
            <div className="home-file-icon purple">
              <Image size={25} />
            </div>
            <div>
              <strong>image.png</strong>
              <span>Image file</span>
            </div>
          </div>

          <div className="home-file-card home-file-card-front">
            <div className="home-file-icon blue">
              <FileType size={27} />
            </div>
            <div>
              <strong>document.pdf</strong>
              <span>PDF document</span>
            </div>
          </div>

          <div className="home-convert-indicator">
            <div className="home-convert-icon">
              <ArrowRight size={23} />
            </div>
            <span>Converted</span>
          </div>

          <div className="home-visual-caption">
            <span className="home-caption-check">✓</span>
            Your files, made easier.
          </div>
        </div>
      </section>

      <section className="home-tools-section" id="tools">
        <div className="home-section-heading">
          <div>
            <span className="home-section-label">OUR TOOLS</span>
            <h2>Everything you need, in one place.</h2>
            <p>
              Choose a tool and get your file ready in a few simple steps.
            </p>
          </div>

          <span className="home-tools-count">5 tools available</span>
        </div>

        <div className="home-tools-grid">
          {tools.map((tool) => {
            const Icon = tool.icon;

            return (
              <Link
                to={tool.path}
                className="home-tool-card"
                key={tool.path}
              >
                <div className={`home-tool-icon ${tool.color}`}>
                  <Icon size={25} strokeWidth={1.9} />
                </div>

                <span className="home-tool-format">{tool.format}</span>

                <h3>{tool.title}</h3>
                <p>{tool.description}</p>

                <div className="home-tool-link">
                  Use tool
                  <ArrowRight size={16} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="home-benefits">
        <div className="home-benefit">
          <div className="home-benefit-icon">
            <Zap size={21} />
          </div>
          <div>
            <h3>Simple workflow</h3>
            <p>Upload your file, choose an action, and get your result.</p>
          </div>
        </div>

        <div className="home-benefit">
          <div className="home-benefit-icon">
            <ShieldCheck size={21} />
          </div>
          <div>
            <h3>No account required</h3>
            <p>Start using the available tools without signing up.</p>
          </div>
        </div>

        <div className="home-benefit">
          <div className="home-benefit-icon">
            <CloudUpload size={21} />
          </div>
          <div>
            <h3>Easy file handling</h3>
            <p>Manage common document and image formats with ease.</p>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <Link to="/" className="home-footer-brand">
          Fast<strong>Convert</strong>
        </Link>
        <p>Simple tools for everyday file conversion.</p>
        <span>© {new Date().getFullYear()} FastConvert</span>
      </footer>
    </main>
  );
}

export default HomePage;
