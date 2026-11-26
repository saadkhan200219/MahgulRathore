"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchMessages = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get("/admin/messages", { params: { page } });
        setMessages(res.data.messages);
        setPagination(res.data.pagination);
      } catch {
        toast.error("Failed to load messages");
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [page]);

  return (
    <div>
      <h1 className="font-heading text-3xl mb-6">Contact Messages</h1>

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : messages.length === 0 ? (
        <p className="text-text-muted">No messages yet.</p>
      ) : (
        <>
          <div className="flex flex-col gap-4 mb-6">
            {messages.map((msg) => (
              <Card key={msg.id} className="gap-2">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">
                    {msg.name} <span className="font-normal text-text-muted">({msg.email})</span>
                  </p>
                  <p className="text-sm text-text-muted">{new Date(msg.createdAt).toLocaleString()}</p>
                </div>
                <p className="whitespace-pre-wrap text-text-muted">{msg.message}</p>
              </Card>
            ))}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            itemLabel="messages"
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
