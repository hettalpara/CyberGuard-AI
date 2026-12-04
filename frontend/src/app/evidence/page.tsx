"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Fingerprint, 
  Search, 
  Upload, 
  Copy, 
  Check, 
  ShieldCheck, 
  Download, 
  Lock, 
  RefreshCw 
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { analyzerService, type ScanResultData } from "@/services/analyzer.service";

interface EvidenceItem {
  id: string;
  name: string;
  type: "URL_TARGET" | "FILE_ARTIFACT" | "INCIDENT_REPORT" | "NETWORK_RECORD";
  hash: string;
  algorithm: "SHA-256";
  timestamp: string;
  status: "PRESERVED" | "VERIFIED" | "CHAIN_LOGGED";
  sourceId?: string;
  notes?: string;
}

export default function EvidencePage() {
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // Live Forensic Hasher state
  const [hasherInput, setHasherInput] = useState("");
  const [hasherResult, setHasherResult] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const [fileHashResult, setFileHashResult] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);
  const [artifactName, setArtifactName] = useState("");

  // Load actual scans to extract genuine evidence records
  useEffect(() => {
    async function loadScansAndBuildEvidence() {
      try {
        setLoading(true);
        const res = await analyzerService.getScanHistory({ page: 1, limit: 50 });
        const scans: ScanResultData[] = (res?.data && res.data.data) ? res.data.data : [];
        
        // Transform actual scan results into forensic evidence items
        const items: EvidenceItem[] = [];

        for (const scan of scans) {
          const scanId = scan.id || "N/A";
          const scanDate = new Date().toISOString();
          
          // Compute standard SHA-256 for the verified target URL
          if (scan.url) {
            // Compute genuine SHA-256 using Web Crypto API
            const msgBuffer = new TextEncoder().encode(scan.url);
            const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const sha256Hex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

            items.push({
              id: `ev-url-${scanId.slice(-6)}`,
              name: `Target URL: ${scan.url.slice(0, 40)}${scan.url.length > 40 ? "..." : ""}`,
              type: "URL_TARGET",
              hash: sha256Hex,
              algorithm: "SHA-256",
              timestamp: scanDate,
              status: "VERIFIED",
              sourceId: scanId,
              notes: `Risk Score: ${scan.riskScore ?? "N/A"} (${scan.riskLevel || "UNKNOWN"})`,
            });
          }
        }

        setEvidenceList(items);
      } catch (err) {
        console.error("Failed to load evidence from scans:", err);
      } finally {
        setLoading(false);
      }
    }

    loadScansAndBuildEvidence();
  }, []);

  // Compute genuine client-side SHA-256 hash using Web Crypto API
  const handleComputeHash = async () => {
    if (!hasherInput.trim()) return;
    try {
      setIsHashing(true);
      const encoder = new TextEncoder();
      const data = encoder.encode(hasherInput);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
      setHasherResult(hashHex);

      // Add to evidence catalog
      const newItem: EvidenceItem = {
        id: `ev-custom-${Date.now().toString().slice(-6)}`,
        name: artifactName.trim() || `Forensic Text Artifact (${hasherInput.slice(0, 20)}...)`,
        type: "FILE_ARTIFACT",
        hash: hashHex,
        algorithm: "SHA-256",
        timestamp: new Date().toISOString(),
        status: "PRESERVED",
        notes: `Length: ${hasherInput.length} chars | Preserved locally`,
      };

      setEvidenceList(prev => [newItem, ...prev]);
      setArtifactName("");
    } catch (err) {
      console.error("Hashing error:", err);
    } finally {
      setIsHashing(false);
    }
  };

  // File upload genuine SHA-256 calculator
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile({ name: file.name, size: file.size });
    setFileHashResult(null);

    try {
      setIsHashing(true);
      const arrayBuffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
      setFileHashResult(hashHex);

      const newItem: EvidenceItem = {
        id: `ev-file-${Date.now().toString().slice(-6)}`,
        name: file.name,
        type: "FILE_ARTIFACT",
        hash: hashHex,
        algorithm: "SHA-256",
        timestamp: new Date().toISOString(),
        status: "PRESERVED",
        notes: `Size: ${(file.size / 1024).toFixed(1)} KB | MIME: ${file.type || "binary"}`,
      };

      setEvidenceList(prev => [newItem, ...prev]);
    } catch (err) {
      console.error("File hashing error:", err);
    } finally {
      setIsHashing(false);
      e.target.value = "";
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(text);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const filteredItems = evidenceList.filter(item => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(query) ||
      item.hash.toLowerCase().includes(query) ||
      item.status.toLowerCase().includes(query) ||
      (item.sourceId && item.sourceId.toLowerCase().includes(query))
    );
  });

  const validDigestCount = evidenceList.filter((item) => /^[a-f0-9]{64}$/i.test(item.hash)).length;

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <ProtectedRoute>
      <div className="app-cg">
        <Sidebar />
        <div className="main-cg">
          <Header />
          <main className="content-cg space-y-6">
            
            {/* Page Header */}
            <div className="page-title-cg flex-wrap gap-4">
              <div>
                <h1>Evidence Management</h1>
                <p>
                  Calculate and preserve SHA-256 hashes for digital evidence and incident investigation.
                </p>
              </div>

              <Link href="/analyzer" className="btn-cg primary shrink-0">
                Scan New Target
              </Link>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-border bg-card p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-muted-foreground uppercase">Total Evidence Records</span>
                  <Fingerprint className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-mono font-bold text-foreground">
                  {evidenceList.length}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">Cataloged threat &amp; file artifacts</p>
              </Card>

              <Card className="border-border bg-card p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-muted-foreground uppercase">Hash Algorithm</span>
                  <Lock className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-2xl font-mono font-bold text-foreground">
                  SHA-256
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">NIST FIPS 180-4 standard</p>
              </Card>

              <Card className="border-border bg-card p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-muted-foreground uppercase">Integrity Status</span>
                  <ShieldCheck className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-mono font-bold text-foreground">
                  {loading
                    ? "Checking..."
                    : evidenceList.length === 0
                    ? "No Records"
                    : `${validDigestCount}/${evidenceList.length} Hashed`}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {loading
                    ? "Loading evidence records..."
                    : evidenceList.length === 0
                    ? "Compute a hash or scan a URL to begin"
                    : "SHA-256 digests computed locally; not externally audited"}
                </p>
              </Card>
            </div>

            {/* Forensic SHA-256 Hasher Tool */}
            <Card className="border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="py-4 px-5 border-b border-border bg-muted/20">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary" />
                  <CardTitle className="text-xs font-bold font-mono uppercase tracking-wider text-foreground">
                    Real-Time SHA-256 Cryptographic Hasher
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-muted-foreground">
                  Compute genuine SHA-256 hashes of suspect payloads, URLs, or local files directly in your browser without transmitting raw payload data.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left Column: Hash Text / URL / Message */}
                  <div className="space-y-3 flex flex-col">
                    <label className="text-xs font-semibold text-foreground block font-mono">
                      Hash Text / URL / Message
                    </label>
                    <input
                      type="text"
                      placeholder="Evidence label (optional, e.g. Phishing Landing Page URL)"
                      value={artifactName}
                      onChange={(e) => setArtifactName(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-md bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <textarea
                      rows={4}
                      placeholder="Enter raw text, suspect link, or headers to compute SHA-256..."
                      value={hasherInput}
                      onChange={(e) => setHasherInput(e.target.value)}
                      className="w-full text-xs p-3 rounded-md bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    />
                    <div>
                      <Button
                        onClick={handleComputeHash}
                        disabled={!hasherInput.trim() || isHashing}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 px-4 font-mono font-medium rounded-md cursor-pointer"
                      >
                        {isHashing ? "Computing..." : "Generate SHA-256 Hash"}
                      </Button>
                    </div>

                    {hasherResult && (
                      <div className="p-3 bg-muted/40 border border-border rounded-lg flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase text-emerald-500 font-bold block">
                            Calculated SHA-256 Digest
                          </span>
                          <code className="text-xs font-mono text-foreground break-all select-all font-semibold">
                            {hasherResult}
                          </code>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyToClipboard(hasherResult)}
                          className="shrink-0 h-8 w-8 text-muted-foreground hover:text-foreground"
                          title="Copy SHA-256"
                        >
                          {copiedHash === hasherResult ? (
                            <Check className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Hash Local Artifact File */}
                  <div className="space-y-3 flex flex-col">
                    <div>
                      <label className="text-xs font-semibold text-foreground block font-mono">
                        Hash Local Artifact File
                      </label>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        File hashing occurs locally in your browser using the WebCrypto API. Raw files are never uploaded to any server.
                      </p>
                    </div>
                    <label className="flex flex-col items-center justify-center flex-1 min-h-[150px] p-6 border-2 border-dashed border-border hover:border-primary/50 rounded-lg cursor-pointer bg-muted/20 hover:bg-muted/40 transition-colors text-center">
                      <Upload className="h-6 w-6 text-primary mb-2" />
                      <span className="text-xs font-medium text-foreground">Select file to calculate SHA-256</span>
                      <span className="text-[10px] text-muted-foreground font-mono mt-1">Processes locally in browser memory</span>
                      <input
                        type="file"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>

                    {selectedFile && (
                      <div className="p-3 bg-muted/40 border border-border rounded-lg space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-foreground truncate">{selectedFile.name}</span>
                          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                            {formatFileSize(selectedFile.size)}
                          </span>
                        </div>
                        {fileHashResult && (
                          <div className="flex items-center justify-between gap-3 pt-1 border-t border-border/60">
                            <div className="min-w-0">
                              <span className="text-[10px] font-mono uppercase text-emerald-500 font-bold block">
                                File SHA-256 Digest
                              </span>
                              <code className="text-xs font-mono text-foreground break-all select-all font-semibold">
                                {fileHashResult}
                              </code>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => copyToClipboard(fileHashResult)}
                              className="shrink-0 h-8 w-8 text-muted-foreground hover:text-foreground"
                              title="Copy File SHA-256"
                            >
                              {copiedHash === fileHashResult ? (
                                <Check className="h-4 w-4 text-emerald-500" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Evidence Catalog Table */}
            <Card className="border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="py-3.5 px-5 border-b border-border bg-card-elevated/40">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-xs font-bold font-mono uppercase tracking-wider text-text-primary">
                      Evidence Inventory ({filteredItems.length})
                    </CardTitle>
                    <CardDescription className="text-xs text-text-secondary">
                      Cryptographic hashes preserved across investigated cyber targets.
                    </CardDescription>
                  </div>

                  {/* Search Filter */}
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-secondary pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search evidence or hash..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full h-8 pl-8 pr-3 text-xs bg-muted/60 border border-border rounded-md text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-1 focus:ring-primary-blue"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="p-8 text-center text-xs font-mono text-text-secondary">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary-blue" />
                    <span>Loading forensic evidence items...</span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <div className="mx-auto w-10 h-10 rounded-full bg-muted flex items-center justify-center text-text-secondary border border-border">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">No Evidence Records Found</p>
                      <p className="text-xs text-text-secondary mt-1">
                        Run an analysis in the URL Scanner or generate a forensic hash using the tool above.
                      </p>
                    </div>
                    <Link href="/analyzer">
                      <Button className="bg-primary-blue hover:bg-primary-blue/90 text-white text-xs h-8 px-4 font-mono font-bold rounded-lg cursor-pointer">
                        Launch URL Scanner
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 font-mono text-[11px] text-text-secondary uppercase">
                          <th className="px-4 py-2.5 font-semibold">Evidence Item</th>
                          <th className="px-4 py-2.5 font-semibold">Algorithm</th>
                          <th className="px-4 py-2.5 font-semibold">Cryptographic Hash (SHA-256)</th>
                          <th className="px-4 py-2.5 font-semibold">Logged Date</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                          <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredItems.map((item) => (
                          <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-3 font-medium text-text-primary">
                              <div className="flex flex-col">
                                <span className="font-semibold truncate max-w-xs">{item.name}</span>
                                {item.notes && (
                                  <span className="text-[10px] text-text-secondary font-mono mt-0.5 truncate max-w-xs">
                                    {item.notes}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-text-secondary">
                              <span className="px-1.5 py-0.5 rounded bg-muted border border-border font-bold">
                                {item.algorithm}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-text-primary">
                              <div className="flex items-center gap-1.5 max-w-xs sm:max-w-md">
                                <code className="truncate text-text-primary bg-muted/40 px-1.5 py-0.5 rounded border border-border/60">
                                  {item.hash}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(item.hash)}
                                  className="text-text-secondary hover:text-text-primary p-1 cursor-pointer shrink-0"
                                  title="Copy Hash"
                                >
                                  {copiedHash === item.hash ? (
                                    <Check className="h-3.5 w-3.5 text-success" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-text-secondary whitespace-nowrap">
                              {new Date(item.timestamp).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 font-mono text-[10px]">
                              <span className="px-2 py-0.5 rounded-full font-bold bg-success/10 text-success border border-success/20">
                                {item.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(item, null, 2));
                                  const downloadAnchor = document.createElement("a");
                                  downloadAnchor.setAttribute("href", dataStr);
                                  downloadAnchor.setAttribute("download", `${item.id}-evidence.json`);
                                  document.body.appendChild(downloadAnchor);
                                  downloadAnchor.click();
                                  downloadAnchor.remove();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-medium rounded border border-border bg-card hover:bg-muted text-text-primary cursor-pointer transition-colors"
                              >
                                <Download className="h-3 w-3" />
                                <span>Export</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
