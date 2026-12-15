"use client";
import { FileDown, Printer } from "lucide-react";

/** Print, or save as PDF: the browser's print dialog offers "Save as PDF" on phones and computers.
 *  The page title becomes the file name (e.g. INV-000016.pdf). */
export default function PrintButton({ fileName, pdf = false }: { fileName?: string; pdf?: boolean }) {
  const run = () => {
    const old = document.title;
    if (fileName) document.title = fileName;
    window.print();
    setTimeout(() => (document.title = old), 1000);
  };
  return pdf ? (
    <button onClick={run} className="btn-ghost" title="Choose 'Save as PDF' in the print window"><FileDown className="h-4 w-4" /> Download PDF</button>
  ) : (
    <button onClick={run} className="btn-ghost"><Printer className="h-4 w-4" /> Print</button>
  );
}
