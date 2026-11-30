const Button = ({ children, ...props }) => (
  <button className="p-2 bg-[var(--chakra-colors-action)] hover:bg-[var(--chakra-colors-actionHover)] active:bg-[var(--chakra-colors-actionPressed)] text-white rounded" {...props}>
    {children}
  </button>
);

export { Button };

