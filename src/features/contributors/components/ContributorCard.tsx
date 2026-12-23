import { h, ComponentChildren } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMeasure } from '@/hooks/useMeasure';
import { useTextLayout } from '@/hooks/useTextLayout';

export interface ContributorSocial {
    icon: any;
    url: string;
}

export interface Contributor {
    name: string;
    role: string;
    description: string;
    socials: ContributorSocial[];
    avatarUrl?: string;
}

const Card = ({ children, className = "" }: { children: ComponentChildren, className?: string }) => (
    <div className={`card bg-vj-surface border border-vj-hairline hover:border-vj-border rounded-vj transition-colors duration-150 ${className}`}>
        <div className="card-body p-5 flex flex-col justify-between">
            {children}
        </div>
    </div>
);

interface ContributorCardProps {
    person: Contributor;
}

const ContributorCard = ({ person }: ContributorCardProps) => {
    const { ref: descRef, width: descWidth } = useMeasure<HTMLParagraphElement>();
    const { lineCount } = useTextLayout(person.description, descWidth, {
        fontSize: 14,
        lineHeight: 20
    });

    return (
        <Card className="h-full">
            <div className="flex gap-4 items-start">
                <div className="avatar placeholder flex-shrink-0">
                    <div className="w-16 h-16 rounded-vj-sm bg-vj-surface-2 text-vj-text flex items-center justify-center text-xl font-medium overflow-hidden border border-vj-hairline">
                        {person.avatarUrl ? (
                            <img src={person.avatarUrl} alt={person.name} className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-vj-text-soft font-mono">{person.name.charAt(0)}</span>
                        )}
                    </div>
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-semibold text-vj-text leading-tight mb-0.5 truncate">{person.name}</h3>
                    <p className="text-xs font-medium text-vj-muted mb-2">{person.role}</p>
                    <p
                        ref={descRef}
                        className={`text-sm text-vj-text-soft mb-3 leading-relaxed ${lineCount > 3 ? 'line-clamp-3' : ''}`}
                    >
                        {person.description}
                    </p>
                    <div className="flex gap-2">
                        {person.socials.map((social: ContributorSocial, sIdx: number) => (
                            <a
                                key={sIdx}
                                href={social.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-9 h-9 flex items-center justify-center rounded-vj-sm bg-vj-surface-2 hover:bg-vj-bg-deep text-vj-muted hover:text-vj-text border border-vj-hairline hover:border-vj-border transition-colors"
                                aria-label={`Link a ${social.url}`}
                            >
                                <FontAwesomeIcon icon={social.icon} className="h-4 w-4" />
                            </a>
                        ))}
                    </div>
                </div>
            </div>
        </Card>
    );
};

export default ContributorCard;
