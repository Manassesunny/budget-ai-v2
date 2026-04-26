export const metadata = {
  title: "Budget.AI — Smart Bank Statement Analyser",
  description: "Upload your bank CSV and AI will categorise every transaction instantly.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
