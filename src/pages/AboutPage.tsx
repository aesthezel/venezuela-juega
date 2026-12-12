import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGithub, faInstagram, faLinkedin, faTwitter, faYoutube } from '@fortawesome/free-brands-svg-icons';
import { ContributorCard, PageLayout } from "@/components";
import { AboutPageProps } from "@/types";

// Definimos los datos fuera para mantener el componente limpio
const CONTRIBUTORS = [
    {
        name: "Raúl Díaz",
        role: "Desarrollador web y base de datos",
        description: "Enriquecedor de la base de datos, creación de nuevos módulos y sistemas relacionados con la plataforma.",
        avatarUrl: "https://venezuela-juega.s3.us-east-005.dream.io/collaborators/raul-diaz.jpg",
        socials: [
            { icon: faGithub, url: "https://github.com/Raukdv" },
            { icon: faLinkedin, url: "https://linkedin.com/in/raul-e-diaz-valladares-devback" },
            { icon: faInstagram, url: "https://www.instagram.com/rauksan" }
        ]
    },
    {
        name: "Edgar E. Sakellariou",
        role: "Contribuidor, redactor y documentador",
        description: "Gestor de recursos técnicos y creador de contenido de utilidad.",
        avatarUrl: "https://venezuela-juega.s3.us-east-005.dream.io/collaborators/edgar-sakellariou.png",
        socials: [
            { icon: faGithub, url: "https://github.com/Eddiusccc" },
            { icon: faLinkedin, url: "https://linkedin.com/in/edgaresakellariou" },
            { icon: faInstagram, url: "https://www.instagram.com/edobledd" }
        ]
    },
    {
        name: "César Márquez",
        role: "Contribuidor y diseñador",
        description: "Colaborador de la iniciativa, encargado de asesorías y aplicación de mejoras para optimizar el diseño gráfico del proyecto.",
        socials: [
            { icon: faYoutube, url: "https://youtube.com/@cesar.marquez" },
            { icon: faInstagram, url: "https://instagram.com/cesmarquezl" }
        ]
    },
    {
        name: "David Pino",
        role: "Mantenedor principal y desarrollador",
        description: "Creador de esta iniciativa, encargado de la recolección de datos y el desarrollo de la plataforma.",
        socials: [
            { icon: faGithub, url: "https://github.com/aesthezel" },
            { icon: faLinkedin, url: "https://linkedin.com/in/aesthezel" },
            { icon: faTwitter, url: "https://x.com/aesthezel" },
            { icon: faInstagram, url: "https://instagram.com/aes.thezel" }
        ]
    }
];

const Card = ({ children, className = "" }: { children: preact.ComponentChildren, className?: string }) => (
    <div className={`bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj p-6 sm:p-8 ${className}`}>
        {children}
    </div>
);

const AboutPage = ({ onNavigateToCatalog }: AboutPageProps) => {
    return (
        <PageLayout backButton={{ onClick: onNavigateToCatalog }} className="text-vj-text-soft">

            {/* Page header */}
            <section className="mb-10" aria-labelledby="about-title">
                <div className="flex items-start gap-4 mb-4">
                    <div className="flex-1">
                        <h1
                            id="about-title"
                            className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] mb-3 text-balance"
                        >
                            Sobre
                            <span className="text-vj-yellow"> Venezuela Juega</span>
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg max-w-2xl leading-relaxed">
                            Conoce la iniciativa, los colaboradores y el propósito detrás de la base de datos de videojuegos venezolanos más completa.
                        </p>
                    </div>
                </div>
            </section>

            <div className="h-px bg-vj-border/50 mb-12" />

            <div className="space-y-12">

                <section aria-labelledby="about-initiative-title">
                    <div className="flex items-center gap-3 mb-6">
                        <h2 id="about-initiative-title" className="text-[length:var(--vj-text-h2)] font-black text-vj-text">
                            Iniciativa
                        </h2>
                    </div>
                    <Card>
                        <p className="vj-prose mb-4">
                            Venezuela Juega es una iniciativa comunitaria sin fines de lucro dedicada a la documentación y visibilización de la industria de desarrollo de videojuegos en Venezuela. Nuestro objetivo es crear una base de datos centralizada, abierta y accesible que sirva como referencia histórica y punto de encuentro para desarrolladores, estudiantes, periodistas y entusiastas.
                        </p>
                        <p className="vj-prose">
                            El proyecto nació en el año 2020 a raíz de la necesidad de unificar la información dispersa sobre los juegos creados por talento venezolano, celebrando nuestros logros y fomentando el crecimiento de la industria local.
                        </p>
                    </Card>
                </section>

                <div className="h-px bg-vj-border/50" />

                <section aria-labelledby="about-contributors-title">
                    <div className="flex items-center gap-3 mb-6">
                        <h2 id="about-contributors-title" className="text-[length:var(--vj-text-h2)] font-black text-vj-text">
                            Colaboradores
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {CONTRIBUTORS.map((person, idx) => (
                            <ContributorCard key={idx} person={person} />
                        ))}
                    </div>
                </section>

                <div className="h-px bg-vj-border/50" />

                <section aria-labelledby="about-sponsors-title">
                    <div className="flex items-center gap-3 mb-6">
                        <h2 id="about-sponsors-title" className="text-[length:var(--vj-text-h2)] font-black text-vj-text">
                            Patrocinadores
                        </h2>
                    </div>
                    <Card>
                        <p className="text-sm text-vj-text-soft mb-4">Gracias a quienes apoyan este proyecto:</p>
                        <div className="flex flex-wrap gap-4 items-center">
                            <div className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 px-4 py-2 min-w-[100px]">
                                <span className="text-vj-muted font-mono text-xs">Próximamente</span>
                            </div>
                        </div>
                    </Card>
                </section>
            </div>
        </PageLayout>
    );
};

export default AboutPage;