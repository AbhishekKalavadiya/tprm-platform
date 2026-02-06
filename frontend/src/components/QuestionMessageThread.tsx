import React, { useState, useEffect, useRef } from 'react';
import { Send, X, Loader2, MessageCircle } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback } from './ui/avatar';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { TypographyH4, TypographySmall, TypographyMuted } from './ui/typography';

interface Message {
    _id: string;
    sender: {
        userId: string;
        name: string;
        role: string;
    };
    content: string;
    createdAt: string;
}

interface QuestionMessageThreadProps {
    assessmentId: string;
    questionId: string;
    questionText: string;
    onClose: () => void;
}

export const QuestionMessageThread: React.FC<QuestionMessageThreadProps> = ({
    assessmentId,
    questionId,
    questionText,
    onClose
}) => {
    const { user } = useAuth();
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const fetchMessages = async () => {
        try {
            const res = await api.get(`/assessment-messages/${assessmentId}/questions/${questionId}`);
            if (res.data.success) {
                setMessages(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch messages', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMessages();
        // Optional: Poll for new messages every 10s
        const interval = setInterval(fetchMessages, 10000);
        return () => clearInterval(interval);
    }, [assessmentId, questionId]);

    // Scroll to bottom on new messages
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async () => {
        if (!newMessage.trim()) return;

        try {
            setSending(true);
            const res = await api.post(`/assessment-messages/${assessmentId}/questions/${questionId}`, {
                content: newMessage
            });

            if (res.data.success) {
                setMessages([...messages, res.data.data]);
                setNewMessage('');
            }
        } catch (err) {
            console.error('Failed to send message', err);
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="fixed inset-y-0 right-0 w-[400px] bg-white shadow-2xl border-l flex flex-col z-50 animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-4 border-b flex justify-between items-start bg-slate-50">
                <div className="flex-1 mr-4">
                    <TypographyH4 className="text-base flex items-center gap-2 mb-1">
                        <MessageCircle className="h-4 w-4 text-primary" />
                        Discussion
                    </TypographyH4>
                    <TypographyMuted className="text-xs line-clamp-2" title={questionText}>
                        Ref: {questionText}
                    </TypographyMuted>
                </div>
                <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                </Button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50" ref={scrollRef}>
                {loading ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : messages.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground">
                        <MessageCircle className="h-10 w-10 mx-auto mb-2 opacity-20" />
                        <TypographySmall>No messages yet</TypographySmall>
                        <p className="text-xs mt-1">Start a conversation about this question.</p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMe = msg.sender.userId === user?.id;
                        return (
                            <div key={msg._id} className={`flex gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                                <Avatar className="h-8 w-8 border bg-white">
                                    <AvatarFallback className="text-xs bg-slate-100 text-slate-600">
                                        {msg.sender.name.charAt(0).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <div className={`flex flex-col max-w-[80%] ${isMe ? 'items-end' : 'items-start'}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[10px] font-semibold text-slate-500">
                                            {isMe ? 'You' : `${msg.sender.name} (${msg.sender.role})`}
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                    <div className={`p-3 rounded-lg text-sm ${isMe
                                            ? 'bg-primary text-primary-foreground rounded-tr-none'
                                            : 'bg-white border shadow-sm rounded-tl-none'
                                        }`}>
                                        {msg.content}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Input Area */}
            <div className="p-4 border-t bg-white">
                <div className="flex gap-2">
                    <Input
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Type a message..."
                        className="flex-1"
                        autoFocus
                    />
                    <Button onClick={handleSend} disabled={!newMessage.trim() || sending} size="icon">
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </Button>
                </div>
                <p className="text-[10px] text-muted-foreground mt-2 text-center">
                    Files should be uploaded via the main question answer field.
                </p>
            </div>
        </div>
    );
};
