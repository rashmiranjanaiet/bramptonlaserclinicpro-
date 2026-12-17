// Same destinations as the clinic's review helper, location and social links.
export const address = '10416 Airport Rd, Brampton, ON L6R 3J6';
const maps = 'https://www.google.com/maps/search/?api=1&query=';
export const CLINIC_SIGNS = [
    { label: 'Google Review', href: maps + encodeURIComponent(`Brampton Laser Clinic, ${address}, Canada`) },
    { label: 'Facebook', href: 'https://www.facebook.com/p/Brampton-Laser-Clinic-100063945697549/' },
    { label: 'Google Map', href: maps + encodeURIComponent(address) },
    { label: 'Instagram', href: 'https://www.instagram.com/bramptonlaser/' },
    { label: 'Mobile Number', href: 'tel:+16477092737' },
];
