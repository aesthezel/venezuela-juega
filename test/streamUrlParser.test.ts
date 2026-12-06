import { describe, it, expect } from 'vitest';
import {
    detectStreamUrlsInSocials,
    isValidStreamUrl,
    parseStreamUrl,
    resolveParentHostname,
} from '@/features/streams/urlParser';

describe('Stream URL Parser (YouTube, Twitch, Kick)', () => {
    it('normalizes parent hostnames by stripping protocol, port, and path', () => {
        expect(resolveParentHostname('https://VenezuelaJuega.com:8443/streams')).toBe('venezuelajuega.com');
        expect(resolveParentHostname('http://localhost:5173/')).toBe('localhost');
        expect(resolveParentHostname('')).toBe('localhost');
    });

    it('parses YouTube watch, youtu.be, live, embed, and shorts URLs', () => {
        const watch = parseStreamUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk', {
            parentHostname: 'venezuelajuega.com',
        });
        expect(watch).not.toBeNull();
        expect(watch?.platform).toBe('youtube');
        expect(watch?.kind).toBe('live-video');
        expect(watch?.embeddable).toBe(true);
        expect(watch?.embedUrl).toBe('https://www.youtube.com/embed/jfKfPfyJRdk?rel=0&modestbranding=1');
        expect(watch?.chatEmbedUrl).toBe(
            'https://www.youtube.com/live_chat?v=jfKfPfyJRdk&embed_domain=venezuelajuega.com'
        );

        const short = parseStreamUrl('https://youtu.be/jfKfPfyJRdk?t=30');
        expect(short?.embedUrl).toContain('https://www.youtube.com/embed/jfKfPfyJRdk');
        expect(short?.canonicalUrl).toBe('https://www.youtube.com/watch?v=jfKfPfyJRdk');

        const live = parseStreamUrl('https://www.youtube.com/live/jfKfPfyJRdk', {
            autoplay: true,
            muted: true,
        });
        expect(live?.kind).toBe('live-video');
        expect(live?.embedUrl).toContain('autoplay=1');
        expect(live?.embedUrl).toContain('mute=1');

        const shorts = parseStreamUrl('https://youtube.com/shorts/jfKfPfyJRdk');
        expect(shorts?.kind).toBe('vod');
        expect(shorts?.chatEmbedUrl).toBeNull();
        expect(shorts?.embeddable).toBe(true);
    });

    it('parses YouTube Channel IDs as embeddable and rejects @handles from direct iframe embedding with guidance', () => {
        const byChannelId = parseStreamUrl('https://www.youtube.com/channel/UCSJ4gkVC6NrvII8umztf0Ow/live');
        expect(byChannelId?.platform).toBe('youtube');
        expect(byChannelId?.kind).toBe('live-channel');
        expect(byChannelId?.embeddable).toBe(true);
        expect(byChannelId?.embedUrl).toContain(
            'https://www.youtube.com/embed/live_stream?channel=UCSJ4gkVC6NrvII8umztf0Ow'
        );

        const byHandle = parseStreamUrl('https://www.youtube.com/@venezuelajuega/live');
        expect(byHandle).not.toBeNull();
        expect(byHandle?.platform).toBe('youtube');
        expect(byHandle?.kind).toBe('channel-handle');
        expect(byHandle?.embeddable).toBe(false);
        expect(byHandle?.embedUrl).toBeNull();
        expect(byHandle?.canonicalUrl).toBe('https://www.youtube.com/@venezuelajuega/live');
        expect(byHandle?.unavailableReason).toContain('@handle');
    });

    it('parses Twitch channels, VODs, and clips with clean parent domain', () => {
        const channel = parseStreamUrl('https://www.twitch.tv/VenezuelaJuega', {
            parentHostname: 'https://venezuelajuega.com:5173',
            autoplay: true,
        });
        expect(channel).not.toBeNull();
        expect(channel?.platform).toBe('twitch');
        expect(channel?.kind).toBe('live-channel');
        expect(channel?.embeddable).toBe(true);
        expect(channel?.requiresParentDomain).toBe(true);
        expect(channel?.embedUrl).toBe(
            'https://player.twitch.tv/?channel=venezuelajuega&parent=venezuelajuega.com&autoplay=true&muted=false'
        );
        expect(channel?.chatEmbedUrl).toBe(
            'https://www.twitch.tv/embed/venezuelajuega/chat?parent=venezuelajuega.com&darkpopout'
        );

        const vod = parseStreamUrl('https://www.twitch.tv/videos/2147483647', {
            parentHostname: 'localhost',
        });
        expect(vod?.kind).toBe('vod');
        expect(vod?.embedUrl).toContain('video=2147483647&parent=localhost');

        const clip = parseStreamUrl('https://clips.twitch.tv/AwesomePlaySlug123', {
            parentHostname: 'localhost',
        });
        expect(clip?.kind).toBe('clip');
        expect(clip?.embedUrl).toContain('https://clips.twitch.tv/embed?clip=AwesomePlaySlug123&parent=localhost');

        const channelClip = parseStreamUrl('https://www.twitch.tv/streamer/clip/ClipSlug999', {
            parentHostname: 'localhost',
        });
        expect(channelClip?.kind).toBe('clip');
        expect(channelClip?.channelOrId).toBe('ClipSlug999');
    });

    it('parses Kick live channels and flags Kick VODs/clips as non-embeddable', () => {
        const kickLive = parseStreamUrl('https://kick.com/CaracasArcade', {
            autoplay: true,
            muted: true,
        });
        expect(kickLive).not.toBeNull();
        expect(kickLive?.platform).toBe('kick');
        expect(kickLive?.kind).toBe('live-channel');
        expect(kickLive?.embeddable).toBe(true);
        expect(kickLive?.embedUrl).toBe('https://player.kick.com/caracasarcade?autoplay=true&muted=true');
        expect(kickLive?.chatEmbedUrl).toBe('https://kick.com/caracasarcade/chatroom');

        const kickPlayer = parseStreamUrl('https://player.kick.com/caracasarcade');
        expect(kickPlayer?.canonicalUrl).toBe('https://kick.com/caracasarcade');

        const kickVod = parseStreamUrl('https://kick.com/caracasarcade/videos/abc-123');
        expect(kickVod?.kind).toBe('vod');
        expect(kickVod?.embeddable).toBe(false);
        expect(kickVod?.embedUrl).toBeNull();

        const kickClip = parseStreamUrl('https://kick.com/caracasarcade/clips/clip_99');
        expect(kickClip?.kind).toBe('clip');
        expect(kickClip?.embeddable).toBe(false);
        expect(kickClip?.embedUrl).toBeNull();
    });

    it('rejects reserved platform routes, unsafe schemes, and unsupported domains', () => {
        expect(parseStreamUrl('')).toBeNull();
        expect(parseStreamUrl('javascript:alert(1)')).toBeNull();
        expect(parseStreamUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
        expect(parseStreamUrl('ftp://twitch.tv/someuser')).toBeNull();
        expect(parseStreamUrl('https://evil.example.com/watch?v=jfKfPfyJRdk')).toBeNull();
        expect(parseStreamUrl('https://www.twitch.tv/directory')).toBeNull();
        expect(parseStreamUrl('https://www.twitch.tv/popout/user/chat')).toBeNull();
        expect(parseStreamUrl('https://kick.com/categories')).toBeNull();
        expect(parseStreamUrl('https://www.youtube.com/playlist?list=PL123')).toBeNull();

        expect(isValidStreamUrl('twitch.tv/venezuelajuega')).toBe(true);
        expect(isValidStreamUrl('https://github.com/aesthezel')).toBe(false);
    });

    it('detects and deduplicates streaming channels from profile social links', () => {
        const detected = detectStreamUrlsInSocials([
            { platform: 'GitHub', url: 'https://github.com/dev' },
            { platform: 'Twitch', url: 'https://www.twitch.tv/StreamerVE' },
            { platform: 'Twitch Mirror', url: 'https://twitch.tv/streamerve' },
            { platform: 'Kick', url: 'https://kick.com/streamerve' },
            { platform: 'YouTube', url: 'https://www.youtube.com/@streamerve' },
        ]);

        expect(detected).toHaveLength(3);
        expect(detected.map((d) => d.parsed.platform)).toEqual(['twitch', 'kick', 'youtube']);
    });
});
