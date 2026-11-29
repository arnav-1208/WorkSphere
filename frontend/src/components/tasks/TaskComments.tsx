
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { getSocket } from "@/lib/socket";

interface Comment {
  id: string;
  taskId: string;
  authorMembershipId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

interface Member {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
}

interface MembersResponse {
  success: boolean;
  members?: Member[];
}

interface CommentsResponse {
  success: boolean;
  comments?: Comment[];
  comment?: Comment;
  message?: string;
}

interface CommentEventPayload {
  comment?: Comment;
  commentId?: string;
  taskId?: string;
}

interface TaskCommentsProps {
  taskId: string;
}

export default function TaskComments({ taskId }: TaskCommentsProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [currentMembershipId, setCurrentMembershipId] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const getMemberName = (membershipId: string) => {
    return (
      members.find((member) => member.membershipId === membershipId)
        ?.fullName || "Organization Member"
    );
  };

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [commentResponse, memberResponse] = await Promise.all([
        apiRequest<CommentsResponse>(
          `/comments?taskId=${encodeURIComponent(taskId)}`
        ),
        apiRequest<MembersResponse>("/organizations/members"),
      ]);

      setComments(commentResponse.comments || []);

      const loadedMembers = memberResponse.members || [];
      setMembers(loadedMembers);

      const storedUser = sessionStorage.getItem("worksphere_user");

      if (storedUser) {
        try {
          const user = JSON.parse(storedUser) as { id?: string };

          const currentMember = loadedMembers.find(
            (member) => member.userId === user.id
          );

          setCurrentMembershipId(currentMember?.membershipId || "");
        } catch {
          setCurrentMembershipId("");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load comments."
      );
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (!expanded) return;

    void loadComments();
  }, [expanded, loadComments]);

  // Real-time comment events.
  useEffect(() => {
    const socket = getSocket();

    if (!socket) return;

    const handleCreated = (payload: CommentEventPayload) => {
      if (payload.taskId !== taskId || !payload.comment) return;

      setComments((previous) => {
        if (previous.some((item) => item.id === payload.comment!.id)) {
          return previous;
        }

        return [...previous, payload.comment!];
      });
    };

    const handleUpdated = (payload: CommentEventPayload) => {
      if (payload.taskId !== taskId || !payload.comment) return;

      setComments((previous) =>
        previous.map((item) =>
          item.id === payload.comment!.id ? payload.comment! : item
        )
      );
    };

    const handleDeleted = (payload: CommentEventPayload) => {
      if (payload.taskId !== taskId || !payload.commentId) return;

      setComments((previous) =>
        previous.filter((item) => item.id !== payload.commentId)
      );
    };

    socket.on("comment:created", handleCreated);
    socket.on("comment:updated", handleUpdated);
    socket.on("comment:deleted", handleDeleted);

    return () => {
      socket.off("comment:created", handleCreated);
      socket.off("comment:updated", handleUpdated);
      socket.off("comment:deleted", handleDeleted);
    };
  }, [taskId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!content.trim()) {
      setError("Please enter a comment.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (editingId) {
        const response = await apiRequest<CommentsResponse>(
          `/comments/${editingId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ content: content.trim() }),
          }
        );

        if (response.comment) {
          setComments((previous) =>
            previous.map((item) =>
              item.id === response.comment!.id ? response.comment! : item
            )
          );
        }
      } else {
        const response = await apiRequest<CommentsResponse>("/comments", {
          method: "POST",
          body: JSON.stringify({
            taskId,
            content: content.trim(),
          }),
        });

        if (response.comment) {
          setComments((previous) => {
            if (previous.some((item) => item.id === response.comment!.id)) {
              return previous;
            }

            return [...previous, response.comment!];
          });
        }
      }

      setContent("");
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save comment."
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditing(comment: Comment) {
    setEditingId(comment.id);
    setContent(comment.content);
    setError("");
  }

  async function deleteComment(commentId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/comments/${commentId}`, {
        method: "DELETE",
      });

      setComments((previous) =>
        previous.filter((item) => item.id !== commentId)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete comment."
      );
    }
  }

  function cancelEditing() {
    setEditingId(null);
    setContent("");
    setError("");
  }

  return (
    <div className="border-t border-gray-100">
      <button
        type="button"
        onClick={() => setExpanded((previous) => !previous)}
        className="flex w-full items-center justify-between px-5 py-3 text-sm font-medium text-blue-700 hover:bg-blue-50"
      >
        <span>
          {expanded ? "Hide Comments" : "View Comments"}
          {expanded ? "" : ` (${comments.length})`}
        </span>

        <span>{expanded ? "−" : "+"}</span>
      </button>

      {expanded && (
        <div className="space-y-4 bg-gray-50 px-5 py-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-gray-500">
              Loading comments...
            </p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-gray-500">
              No comments yet. Start the conversation.
            </p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => {
                const isAuthor =
                  currentMembershipId !== "" &&
                  comment.authorMembershipId === currentMembershipId;

                return (
                  <div
                    key={comment.id}
                    className="rounded-lg border border-gray-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-700">
                        {getMemberName(comment.authorMembershipId)}
                        {isAuthor && (
                          <span className="ml-2 text-blue-600">
                            (You)
                          </span>
                        )}
                      </span>

                      <span className="text-xs text-gray-400">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800">
                      {comment.content}
                    </p>

                    {isAuthor && (
                      <div className="mt-3 flex gap-3">
                        <button
                          type="button"
                          onClick={() => startEditing(comment)}
                          className="text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteComment(comment.id)}
                          className="text-xs font-medium text-red-600 hover:text-red-800"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              rows={3}
              maxLength={5000}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Write a comment..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-gray-400">
                {content.length}/5000 characters
              </span>

              <div className="flex gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700"
                  >
                    Cancel
                  </button>
                )}

                <button
                  type="submit"
                  disabled={saving || !content.trim()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Comment"
                      : "Add Comment"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
