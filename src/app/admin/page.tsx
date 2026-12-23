"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { formatDate } from "@/lib/utils";

interface AdminUser {
  id: string;
  username: string;
  approved: boolean;
  isAdmin: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  lastChangeAt: string | null;
  _count: { tours: number; ascents: number };
}

export default function AdminPage() {
  const { update: refreshSession } = useSession();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    const response = await fetch("/api/admin/users");
    if (response.ok) {
      setUsers(await response.json());
    } else {
      setError("This page is only for admins.");
    }
  }, []);

  useEffect(() => {
    loadUsers().catch(() => setError("The users could not be loaded."));
  }, [loadUsers]);

  const change = async (user: AdminUser, method: "PATCH" | "DELETE", approved?: boolean) => {
    const response = await fetch(`/api/admin/users/${user.id}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "PATCH" ? JSON.stringify({ approved }) : undefined,
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      alert(result.error || "That did not work. Please try again.");
    }
    await loadUsers();
    await refreshSession(); // Updates the number in the menu
  };

  if (error) {
    return <p className="p-12 text-center text-mountain-700">{error}</p>;
  }
  if (!users) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  const waiting = users.filter((user) => !user.approved);
  const active = users.filter((user) => user.approved);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-mountain-900">Admin</h1>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold">
            No access ({waiting.length})
          </h2>
        </CardHeader>
        <CardContent>
          {waiting.length === 0 && (
            <p className="text-mountain-600">Nobody is waiting for approval.</p>
          )}
          <ul className="divide-y divide-mountain-200">
            {waiting.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium text-mountain-900">{user.username}</p>
                  <p className="text-sm text-mountain-600">
                    Signed up {formatDate(user.createdAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => change(user, "PATCH", true)}>
                    Approve
                  </Button>
                  {user._count.tours + user._count.ascents === 0 ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (confirm(`Remove the account "${user.username}"?`)) {
                          change(user, "DELETE");
                        }
                      }}
                    >
                      Reject
                    </Button>
                  ) : (
                    <Link href={`/admin/users/${user.id}`}>
                      <Button size="sm" variant="ghost">
                        View data
                      </Button>
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold">Users ({active.length})</h2>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-mountain-600">
              <tr>
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 pr-4 text-right font-medium">Tours</th>
                <th className="py-2 pr-4 text-right font-medium">Ascents</th>
                <th className="py-2 pr-4 font-medium">Last seen</th>
                <th className="py-2 pr-4 font-medium">Last change</th>
                <th className="py-2 pr-4 font-medium">Joined</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-mountain-200">
              {active.map((user) => (
                <tr key={user.id}>
                  <td className="py-3 pr-4">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="font-medium text-primary-600 hover:text-primary-700"
                    >
                      {user.username}
                    </Link>
                    {user.isAdmin && (
                      <span className="ml-2 text-mountain-500">admin</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums">
                    {user._count.tours}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums">
                    {user._count.ascents}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4">
                    {user.lastSeenAt ? formatDate(user.lastSeenAt) : "Not yet recorded"}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4">
                    {user.lastChangeAt ? formatDate(user.lastChangeAt) : "Never"}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="py-3 text-right">
                    {!user.isAdmin && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (
                            confirm(
                              `Block "${user.username}"? They can no longer sign in, but their data is kept.`
                            )
                          ) {
                            change(user, "PATCH", false);
                          }
                        }}
                      >
                        Block
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
