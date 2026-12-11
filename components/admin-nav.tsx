import Link from "next/link";

const links = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/merchants", "Merchants"],
  ["/admin/listings", "Listings"],
  ["/admin/orders", "Orders & payments"],
];

export function AdminNav() {
  return (
    <nav aria-label="Administration" style={{ display: "flex", flexWrap: "wrap", gap: 9, margin: "22px 0 30px" }}>
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="btn btn-light" style={{ borderRadius: 10 }}>{label}</Link>
      ))}
    </nav>
  );
}
