
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/layout/Navbar";

import HomePage from "./pages/HomePage";
import MergePDFPage from "./pages/MergePDFPage";
import SplitPDFPage from "./pages/SplitPDFPage";
import CompressPDFPage from "./pages/CompressPDFPage";
import PDFToDOCPage from "./pages/PDFToDOCPage";
import PNGToJPGPage from "./pages/PNGToJPGPage";

import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/merge-pdf" element={<MergePDFPage />} />
        <Route path="/split-pdf" element={<SplitPDFPage />} />
        <Route path="/compress-pdf" element={<CompressPDFPage />} />
        <Route path="/pdf-to-doc" element={<PDFToDOCPage />} />
        <Route path="/png-to-jpg" element={<PNGToJPGPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
