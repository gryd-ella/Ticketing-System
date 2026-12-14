// Check if user is logged in
const isAuthenticated = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please login first."
        });
    }

    next();
};

// Check user role
const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        if (!roles.includes(req.session.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Unauthorized role."
            });
        }

        next();
    };
};

module.exports = {
    isAuthenticated,
    authorizeRole
};